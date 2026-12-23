"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button, Card, Dialog, EmptyState, Notice, Skeleton } from "@/lib/planer";
import { supabase } from "@/lib/supabase";
import { PatisserieHinweis, usePatisserie } from "@/components/Patisserie";
import { istDessert, ohnePatisserie } from "@/lib/patisserie";
import { alleSeitenInTeilen } from "@/lib/seiten";
import { formatDatum } from "@/lib/format";
import { fehlerText } from "@/lib/fehler";
import { useStufe } from "@/components/Anmeldung";
import { useBestaetigen } from "@/components/Bestaetigen";
import {
  FOTO_BUCKET, anrichteGruppen, fotoPfad, fotosNachGericht, gerichtSchluessel, herkunft, verkleinern,
  type AnrichteFoto, type AnrichteGericht,
} from "@/lib/anrichtefoto";


type Daten = {
  anlass: { id: string; name: string; datum: string | null } | null;
  gerichte: AnrichteGericht[];
  fotos: AnrichteFoto[];
  anlassNamen: Map<string, string>;
  urls: Map<string, string>;
};

async function laden(id: string): Promise<Daten> {
  const [a, l] = await Promise.all([
    supabase.from("anlass").select("id, name, datum").eq("id", id).maybeSingle(),
    supabase.from("menuelinie").select("id, reihenfolge").eq("anlass_id", id),
  ]);
  if (a.error) throw a.error;
  if (l.error) throw l.error;
  const linien = new Map((l.data ?? []).map((x) => [x.id, x.reihenfolge]));
  // In Teilen und seitenweise: grosse Anlässe (WEF 2027) haben über 1000 Gerichte.
  const g = await alleSeitenInTeilen([...linien.keys()], (teil, von, bis) =>
    supabase.from("menuelinie_gericht").select("id, gericht_id, bezeichnung, gang, reihenfolge, menuelinie_id").in("menuelinie_id", teil).order("id").range(von, bis),
  );
  const gerichte: AnrichteGericht[] = g.map((x) => ({
    id: x.id, gericht_id: x.gericht_id, bezeichnung: x.bezeichnung, gang: x.gang, reihenfolge: x.reihenfolge, linieReihenfolge: linien.get(x.menuelinie_id) ?? 0,
  }));
  const katalog = [...new Set(gerichte.map((x) => x.gericht_id).filter((x): x is string => !!x))];
  const eigene = gerichte.filter((x) => !x.gericht_id).map((x) => x.id);
  const FOTO_SPALTEN = "id, gericht_id, linie_gericht_id, anlass_id, pfad, bemerkung, erstellt_am";
  const [fk, fe] = await Promise.all([
    alleSeitenInTeilen(katalog, (teil, von, bis) => supabase.from("gericht_foto").select(FOTO_SPALTEN).in("gericht_id", teil).order("id").range(von, bis)),
    alleSeitenInTeilen(eigene, (teil, von, bis) => supabase.from("gericht_foto").select(FOTO_SPALTEN).in("linie_gericht_id", teil).order("id").range(von, bis)),
  ]);
  const fotos = [...new Map([...fk, ...fe].map((x) => [x.id, x])).values()];
  const anlassIds = [...new Set(fotos.map((x) => x.anlass_id).filter((x): x is string => !!x))];
  const [n, u] = await Promise.all([
    anlassIds.length ? supabase.from("anlass").select("id, name").in("id", anlassIds) : Promise.resolve({ data: [], error: null }),
    fotos.length ? supabase.storage.from(FOTO_BUCKET).createSignedUrls(fotos.map((x) => x.pfad), 60 * 60 * 8) : Promise.resolve({ data: [], error: null }),
  ]);
  if (n.error) throw n.error;
  if (u.error) throw u.error;
  return {
    anlass: a.data,
    gerichte,
    fotos,
    anlassNamen: new Map((n.data ?? []).map((x) => [x.id, x.name])),
    urls: new Map((u.data ?? []).flatMap((x) => (x.signedUrl && x.path ? [[x.path, x.signedUrl] as [string, string]] : []))),
  };
}

function Anrichten() {
  const id = useSearchParams().get("id") ?? "";
  const schreiben = useStufe() !== "scannen";
  const [daten, setDaten] = useState<Daten | null>(null);
  const [hinweis, setHinweis] = useState<{ titel: string; text: string } | null>(null);
  const [meldung, setMeldung] = useState("");
  const [laedt, setLaedt] = useState<string | null>(null);
  const { zeigen } = usePatisserie();
  const [gross, setGross] = useState<AnrichteFoto | null>(null);
  const [fragen, rueckfrage] = useBestaetigen();
  const eingabe = useRef<HTMLInputElement>(null);
  const ziel = useRef<AnrichteGericht | null>(null);
  const anfrage = useRef(0);

  const neuLaden = useCallback(() => {
    const nr = ++anfrage.current;
    return laden(id).then(
      (d) => {
        if (nr === anfrage.current) setDaten(d);
      },
      (e: Error) => {
        if (nr === anfrage.current) setHinweis({ titel: "Fotos nicht geladen", text: fehlerText(e) });
      },
    );
  }, [id]);

  useEffect(() => {
    if (id) neuLaden();
  }, [id, neuLaden]);

  if (!id) return <Notice title="Kein Anlass gewählt">Bitte einen Anlass aus der Liste öffnen.</Notice>;
  if (daten && !daten.anlass) return <Notice title="Anlass nicht gefunden">Den Anlass gibt es nicht oder er wurde gelöscht.</Notice>;

  const waehlen = (g: AnrichteGericht) => {
    ziel.current = g;
    eingabe.current?.click();
  };

  async function hochladen(dateien: File[]) {
    const g = ziel.current;
    if (!g || dateien.length === 0) return;
    setHinweis(null);
    setLaedt(gerichtSchluessel(g));
    let ok = 0;
    try {
      for (const datei of dateien) {
        const bild = await verkleinern(datei);
        const pfad = fotoPfad(g, crypto.randomUUID());
        const up = await supabase.storage.from(FOTO_BUCKET).upload(pfad, bild, { contentType: "image/jpeg" });
        if (up.error) throw up.error;
        const r = await supabase.from("gericht_foto").insert({
          gericht_id: g.gericht_id,
          linie_gericht_id: g.gericht_id ? null : g.id,
          anlass_id: id,
          pfad,
        });
        if (r.error) {
          await supabase.storage.from(FOTO_BUCKET).remove([pfad]);
          throw r.error;
        }
        ok++;
      }
      setMeldung(`${ok === 1 ? "Foto" : `${ok} Fotos`} zu ${g.bezeichnung} gespeichert.`);
    } catch (e) {
      setHinweis({ titel: ok ? `Nur ${ok} von ${dateien.length} Fotos gespeichert` : "Foto nicht gespeichert", text: fehlerText(e) });
    } finally {
      setLaedt(null);
      await neuLaden();
    }
  }

  async function loeschen(f: AnrichteFoto) {
    const r = await supabase.from("gericht_foto").delete().eq("id", f.id);
    if (r.error) return setHinweis({ titel: "Foto nicht gelöscht", text: fehlerText(r.error) });
    // Die Datei zuletzt: bleibt sie stehen, stört sie niemanden.
    await supabase.storage.from(FOTO_BUCKET).remove([f.pfad]);
    setGross(null);
    setMeldung("Foto gelöscht.");
    await neuLaden();
  }

  const a = daten?.anlass ?? null;
  const alleGruppen = daten ? anrichteGruppen(daten.gerichte) : [];
  const gruppen = ohnePatisserie(alleGruppen, zeigen, istDessert);
  const zahl = (g: typeof alleGruppen) => g.reduce((n, x) => n + x.gerichte.length, 0);
  const fotos = daten ? fotosNachGericht(daten.fotos) : new Map<string, AnrichteFoto[]>();

  return (
    <>
      <header className="pl-head">
        <div>
          <div className="pl-crumb">
            <a href="/anlaesse/">Anlässe</a> · {a ? <a href={`/anlaesse/bearbeiten/?id=${a.id}`}>{a.name}</a> : <Skeleton variant="zahl" />}
            {a?.datum ? ` · ${formatDatum(a.datum)}` : null}
          </div>
          <h1 className="pl-h1">Anrichtefotos</h1>
          <p className="pl-muted">
            So wird angerichtet. Ein Foto gilt für das Gericht und erscheint bei jedem Anlass mit diesem Gericht, also auch nach dem Tasting beim eigentlichen Anlass.
          </p>
        </div>
      </header>

      {hinweis ? <Notice role="alert" title={hinweis.titel}>{hinweis.text}</Notice> : null}
      <p className="pl-small" role="status">{meldung}</p>

      <input
        ref={eingabe}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          const dateien = [...(e.target.files ?? [])];
          e.target.value = "";
          void hochladen(dateien);
        }}
      />

      <PatisserieHinweis anzahl={zahl(alleGruppen) - zahl(gruppen)} was={["Gericht", "Gerichte"]} />

      {!daten ? (
        hinweis ? null : <Skeleton variant="zeile" label="Fotos werden geladen" />
      ) : alleGruppen.length === 0 ? (
        <EmptyState title="Keine Gerichte" text="Dieser Anlass hat noch keine Gerichte in einer Menülinie." />
      ) : (
        gruppen.map((gr) => (
          <section key={gr.gang}>
            <h2 className="pl-eyebrow">{gr.gang}</h2>
            {gr.gerichte.map((g) => {
              const liste = fotos.get(gerichtSchluessel(g)) ?? [];
              const k = gerichtSchluessel(g);
              return (
                <Card
                  key={k}
                  title={g.bezeichnung}
                  meta={liste.length ? `${liste.length} ${liste.length === 1 ? "Foto" : "Fotos"}` : "noch kein Foto"}
                  actions={
                    schreiben ? (
                      <Button icon="plus" onClick={() => waehlen(g)} disabled={laedt !== null}>
                        {laedt === k ? "Wird hochgeladen …" : "Foto"}
                      </Button>
                    ) : undefined
                  }
                >
                  {liste.length ? (
                    <div className="pl-grid-3">
                      {liste.map((f) => (
                        <figure key={f.id} style={{ margin: 0 }}>
                          <button
                            type="button"
                            onClick={() => setGross(f)}
                            aria-label={`Foto ${g.bezeichnung} gross anzeigen`}
                            style={{ display: "block", width: "100%", padding: 0, border: "1px solid var(--border)", borderRadius: "var(--radius-md)", background: "var(--ground)", cursor: "zoom-in", overflow: "hidden" }}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element -- statischer Export, Bild aus dem Speicher mit Ablaufdatum */}
                            <img src={daten.urls.get(f.pfad)} alt={`Angerichtet: ${g.bezeichnung}`} loading="lazy" style={{ display: "block", width: "100%", aspectRatio: "4 / 3", objectFit: "cover" }} />
                          </button>
                          <figcaption className="pl-small pl-muted">{herkunft(f, daten.anlassNamen)}</figcaption>
                        </figure>
                      ))}
                    </div>
                  ) : null}
                </Card>
              );
            })}
          </section>
        ))
      )}

      {gross && daten ? (
        <Dialog
          open
          title={daten.gerichte.find((g) => gerichtSchluessel(g) === (gross.gericht_id ?? `linie:${gross.linie_gericht_id}`))?.bezeichnung ?? "Foto"}
          meta={herkunft(gross, daten.anlassNamen)}
          onClose={() => setGross(null)}
          actions={
            <>
              {schreiben ? (
                <Button
                  onClick={() =>
                    fragen({
                      titel: "Foto löschen?",
                      text: "Das Foto wird bei allen Anlässen mit diesem Gericht entfernt.",
                      bestaetigen: "Foto löschen",
                      aktion: () => loeschen(gross),
                    })
                  }
                >
                  Löschen
                </Button>
              ) : null}
              <Button variant="primary" onClick={() => setGross(null)}>Schliessen</Button>
            </>
          }
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- statischer Export, Bild aus dem Speicher mit Ablaufdatum */}
          <img src={daten.urls.get(gross.pfad)} alt="Angerichtetes Gericht" style={{ display: "block", width: "100%", height: "auto", borderRadius: "var(--radius-md)" }} />
        </Dialog>
      ) : null}
      {rueckfrage}
    </>
  );
}

export default function AnlassAnrichten() {
  return (
    <Suspense>
      <Anrichten />
    </Suspense>
  );
}
