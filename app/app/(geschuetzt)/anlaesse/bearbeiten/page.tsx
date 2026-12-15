"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button, Notice, StatusPill, Skeleton } from "@/lib/planer";
import { supabase } from "@/lib/supabase";
import { alleSeiten, alleSeitenInTeilen } from "@/lib/seiten";
import { formatDatum } from "@/lib/format";
import { ANLASS_SPALTEN, kopieVorschlag, type KomponenteWahl, rezeptSlugs, statusLabel, statusPill, zeitraum, type Anlass, type LinieGericht, type LinieKomponente, type Menuelinie, type Pruefhinweis, type Service } from "@/lib/anlass";
import { Vollstaendigkeit } from "@/components/anlass/Vollstaendigkeit";
import { AnlassKopf, type Stamm } from "@/components/anlass/AnlassKopf";
import { Services } from "@/components/anlass/Services";
import { Geschirr } from "@/components/anlass/Geschirr";
import { Menuelinien, type KatalogGericht, type LinieGaeste } from "@/components/anlass/Menuelinien";
import { Karten, type Vorlage } from "@/components/anlass/Karten";
import { fehlerText } from "@/lib/fehler";
import { useStufe } from "@/components/Anmeldung";
import { darf, sichtbar } from "@/lib/stufe";
import { AnlassErfassen } from "@/components/anlass/AnlassErfassen";
import { useBestaetigen } from "@/components/Bestaetigen";

type Daten = {
  anlass: Anlass | null;
  services: Service[];
  linien: Menuelinie[];
  gaeste: LinieGaeste[];
  gerichte: LinieGericht[];
  komponenten: LinieKomponente[];
  karten: Vorlage[];
  vorlagen: Vorlage[];
  pruef: Pruefhinweis[];
};


type StammDaten = Stamm & { katalog: KatalogGericht[]; komponentenWahl: KomponenteWahl[]; kategorien: string[]; rezeptVonKomponente: Map<string, string>; rezeptVonGericht: Map<string, string> };

async function stammLaden(): Promise<StammDaten> {
  const [s, b, a, g, kat] = await Promise.all([
    supabase.from("saison").select("id, name").order("name"),
    supabase.from("betrieb_mit_faktor").select("code, name, faktor_vk").order("name"),
    supabase.from("angebotsform").select("code, name").order("reihenfolge"),
    // Gerichtkatalog wächst gegen 1000 Zeilen: seitenweise.
    alleSeiten((von, bis) => supabase.from("gericht_katalog").select("id, name, gang, kategorie, rezept_id").order("name").order("id").range(von, bis)).then((data) => ({ data, error: null })),
    supabase.from("kategorie").select("code").order("reihenfolge"),
  ]);
  for (const x of [s, b, a, g, kat]) if (x.error) throw x.error;
  // Für den Sprung zur Rezeptkarte: nur Komponenten mit verknüpftem Rezept.
  const [komp, rez, wahl] = await Promise.all([
    alleSeiten((von, bis) => supabase.from("komponente").select("id, rezept_id").not("rezept_id", "is", null).order("id").range(von, bis)),
    alleSeiten((von, bis) => supabase.from("rezept").select("id, slug").order("id").range(von, bis)),
    // Für «Komponente hinzufügen»: alle Komponenten der Kollektion (rund 600).
    alleSeiten((von, bis) => supabase.from("komponente").select("id, name, kategorie").order("id").range(von, bis)),
  ]);
  return {
    saisons: s.data ?? [], betriebe: (b.data ?? []).map((x) => ({ code: x.code ?? "", name: x.name ?? "", faktor_vk: x.faktor_vk })), angebotsformen: a.data ?? [],
    katalog: (g.data ?? []).map(({ id, name, gang, kategorie }) => ({ id, name, gang, kategorie })),
    komponentenWahl: wahl,
    kategorien: (kat.data ?? []).map((x) => x.code),
    rezeptVonKomponente: rezeptSlugs(komp, rez),
    rezeptVonGericht: rezeptSlugs(g.data ?? [], rez),
  };
}

async function laden(id: string): Promise<Daten> {
  const [a, sv, l, lg, v, p] = await Promise.all([
    supabase.from("anlass").select(ANLASS_SPALTEN).eq("id", id).maybeSingle(),
    supabase.from("service").select("*").eq("anlass_id", id),
    supabase.from("menuelinie").select("*").eq("anlass_id", id),
    supabase.from("menuelinie_gaeste").select("menuelinie_id, gaeste, herleitung, services").eq("anlass_id", id),
    supabase.from("karte_uebersicht").select("id, name, anlass_id, anlass, positionen").order("name"),
    supabase.from("anlass_pruefhinweis").select("code, farbe, text, bezug, rang").eq("anlass_id", id),
  ]);
  for (const x of [a, sv, l, lg, v, p]) if (x.error) throw x.error;
  const linienIds = (l.data ?? []).map((x) => x.id);
  // In Teilen laden: Hunderte IDs in einer Adresse ergeben «Bad Request» (WEF 2027: 121 Linien, 1207 Gerichte).
  const nachId = <T extends { id: string }>(x: T[]) => x.sort((p, q) => (p.id < q.id ? -1 : p.id > q.id ? 1 : 0));
  const gerichte = nachId(
    await alleSeitenInTeilen(linienIds, (teil, von, bis) =>
      supabase.from("menuelinie_gericht").select("*").in("menuelinie_id", teil).order("id").range(von, bis),
    ),
  );
  const gerichtIds = gerichte.map((x) => x.id);
  // Grosse Anlässe haben Hunderte Komponentenzeilen (Spengler Cup 344): seitenweise laden.
  const komponenten = nachId(
    await alleSeitenInTeilen(gerichtIds, (teil, von, bis) =>
      supabase.from("menuelinie_komponente").select("*").in("linie_gericht_id", teil).order("id").range(von, bis),
    ),
  );
  const vorlagen = (v.data ?? []).map((x) => ({ id: x.id ?? "", name: x.name ?? "", anlassId: x.anlass_id, anlass: x.anlass, positionen: x.positionen ?? 0 }));
  return {
    anlass: a.data,
    services: sv.data ?? [],
    linien: l.data ?? [],
    gaeste: lg.data ?? [],
    gerichte,
    komponenten,
    karten: vorlagen.filter((x) => x.anlassId === id),
    vorlagen,
    pruef: (p.data ?? []).map((x) => ({ code: x.code ?? "", farbe: x.farbe ?? "gelb", text: x.text ?? "", bezug: x.bezug, rang: x.rang ?? 0 })),
  };
}

function Bearbeiten() {
  const id = useSearchParams().get("id") ?? "";
  const stufe = useStufe();
  const router = useRouter();
  const planen = darf(stufe, "planen");
  const [kopieren, setKopieren] = useState(false);
  const [fragen, rueckfrage] = useBestaetigen();
  const [stamm, setStamm] = useState<StammDaten | null>(null);
  const [daten, setDaten] = useState<Daten | null>(null);
  const [hinweis, setHinweis] = useState<{ titel: string; text: string } | null>(null);
  const [meldung, setMeldung] = useState("");
  const meldungRef = useRef<HTMLParagraphElement>(null);
  const anfrage = useRef(0);

  // Nur die jüngste Antwort zählt.
  const neuLaden = useCallback(() => {
    const nr = ++anfrage.current;
    return laden(id).then(
      (d) => {
        if (nr === anfrage.current) setDaten(d);
      },
      (e: Error) => {
        if (nr === anfrage.current) setHinweis({ titel: "Anlass nicht geladen", text: fehlerText(e) });
      },
    );
  }, [id]);

  useEffect(() => {
    if (!id) return;
    stammLaden().then(setStamm, (e: Error) => setHinweis({ titel: "Stammdaten nicht geladen", text: fehlerText(e) }));
    neuLaden();
  }, [id, neuLaden]);

  if (!id) return <Notice title="Kein Anlass gewählt">Bitte einen Anlass aus der Liste öffnen.</Notice>;
  if (daten && !daten.anlass) return <Notice title="Anlass nicht gefunden">Den Anlass gibt es nicht oder er wurde gelöscht.</Notice>;
  if (daten?.anlass?.status === "offerte" && !sichtbar(stufe, "/offerten")) return <Notice title="Nicht freigegeben">Offerten gehören nicht zu deiner Stufe.</Notice>;

  // Fokus auf die Meldung: der geklickte Button kann nach dem Neuladen verschwunden sein.
  const melden = (text: string) => {
    setHinweis(null);
    setMeldung(text);
    requestAnimationFrame(() => meldungRef.current?.focus());
  };
  const fehler = (titel: string, text: string) => {
    setHinweis({ titel, text });
    setMeldung("");
  };
  const a = daten?.anlass ?? null;

  // Löschen nimmt Services, Menülinien, Geschirr und Karten mit. Hat der Anlass schon Kisten, Chargen, Teilproduktion,
  // Scans oder Transporttemperaturen, verweigert die Datenbank es (HACCP); dann bleibt er im Archiv.
  async function loeschen(x: NonNullable<typeof a>) {
    const r = await supabase.from("anlass").delete().eq("id", x.id);
    if (r.error) {
      return fehler(
        `${x.name} nicht gelöscht`,
        r.error.code === "23503"
          ? "Zum Anlass gibt es schon Kisten, Chargen, Teilproduktion oder Scans. Diese bleiben für HACCP erhalten, darum lässt sich der Anlass nicht löschen. Status auf «Durchgeführt» setzen, dann steht er im Archiv."
          : fehlerText(r.error),
      );
    }
    router.push("/anlaesse/");
  }

  return (
    <>
      <header className="pl-head">
        <div>
          <div className="pl-crumb">
            <a href="/anlaesse/">Anlässe</a> · {a ? `${a.nummer ?? "[Nummer]"} · ${zeitraum(a.datum, a.datum_bis, formatDatum)} · ${a.ort ?? "[Ort]"}` : <Skeleton variant="zahl" />}
          </div>
          <h1 className={a ? "pl-h1 pl-h1--name" : "pl-h1"}>{a?.name ?? "Anlass"}</h1>
        </div>
        <div className="pl-actions">
          {a ? <StatusPill status={statusPill(a.status)}>{statusLabel(a.status)}</StatusPill> : null}
          {a ? <Button variant="primary" href={`/anlaesse/mep/?id=${a.id}`}>Mep-Liste</Button> : null}
          {a ? <Button href={`/anlaesse/anrichten/?id=${a.id}`}>Anrichtefotos</Button> : null}
          {a && planen && a.status !== "offerte" ? (
            <>
              <Button onClick={() => setKopieren(true)}>Anlass kopieren</Button>
              <Button
                onClick={() =>
                  fragen({
                    titel: `${a.name} löschen?`,
                    text: `Der Anlass wird mit ${daten?.services.length ?? 0} Service(s), ${daten?.linien.length ?? 0} Menülinie(n), allen Gerichten, Mengen, Geschirr und Karten gelöscht. Das lässt sich nicht rückgängig machen. Für einen ähnlichen Anlass besser «Anlass kopieren».`,
                    bestaetigen: "Anlass löschen",
                    aktion: () => loeschen(a),
                  })
                }
              >
                Löschen
              </Button>
            </>
          ) : null}
        </div>
      </header>

      {hinweis ? <Notice role="alert" title={hinweis.titel}>{hinweis.text}</Notice> : null}
      {a?.status === "offerte" ? <Notice title="Das ist eine Offerte">Offerten werden unter Offerten bearbeitet und dort bestätigt.</Notice> : null}
      <p className="pl-small" role="status" tabIndex={-1} ref={meldungRef}>{meldung}</p>

      {daten && a && stamm ? (
        <>
          <Vollstaendigkeit hinweise={daten.pruef} anlassId={a.id} kleinanlass={a.produktion === "anlass"} />
          <AnlassKopf
            key={a.id}
            anlass={a}
            stamm={stamm}
            onFehler={(text) => setHinweis({ titel: "Nicht gespeichert", text })}
            onGespeichert={(neu) => {
              setHinweis(null);
              setDaten({ ...daten, anlass: neu });
              melden("Anlass gespeichert.");
            }}
          />
          <Services anlass={a} services={daten.services} linien={daten.linien} onGeaendert={neuLaden} onMeldung={melden} onFehler={fehler} />
          <Menuelinien
            anlassId={a.id}
            linien={daten.linien}
            gaeste={daten.gaeste}
            gerichte={daten.gerichte}
            komponenten={daten.komponenten}
            katalog={stamm.katalog}
            komponentenWahl={stamm.komponentenWahl}
            kategorien={stamm.kategorien}
            rezeptVonKomponente={stamm.rezeptVonKomponente}
            rezeptVonGericht={stamm.rezeptVonGericht}
            onGeaendert={neuLaden}
            onMeldung={melden}
            onFehler={fehler}
          />
          <Geschirr
            anlassId={a.id}
            angebotsform={a.angebotsform}
            gaenge={[...new Set(daten.gerichte.map((g) => g.gang))]}
            onMeldung={melden}
            onFehler={fehler}
          />
          <Karten anlassId={a.id} karten={daten.karten} vorlagen={daten.vorlagen} onMeldung={melden} />
        </>
      ) : (
        (hinweis ? <p className="pl-muted" role="status">Keine Daten.</p> : <Skeleton variant="zeile" label="Anlass wird geladen" />)
      )}
      {a && planen && kopieren ? <AnlassErfassen onClose={() => setKopieren(false)} vorlagen={[{ id: a.id, name: a.name }]} start={kopieVorschlag(a)} /> : null}
      {rueckfrage}
    </>
  );
}

export default function AnlassBearbeiten() {
  return (
    <Suspense>
      <Bearbeiten />
    </Suspense>
  );
}
