"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Button, Card, DataTable, EmptyState, KpiTile, Notice, Select, Skeleton, StatusPill } from "@/lib/planer";
import { supabase } from "@/lib/supabase";
import { alleSeiten } from "@/lib/seiten";
import { fehlerText } from "@/lib/fehler";
import { formatDatum, formatMenge, formatZahl } from "@/lib/format";
import { passKonservierung } from "@/lib/kueche";
import type { ZuteilungKurz } from "@/lib/produktionsliste";
import { anlassHaltbar, anlassNachKategorie, anlassUnterzeile, artText, heuteZuerich, lagerText, passAnlaesse, QUELLE_OPTIONEN, quelleWahl, quelleWert, zuteilungFehlt, zuteilungHref, type AnlassKopf, type AnlassZeile, type QuelleWahl } from "@/lib/kleinanlass";
import { RezeptLink } from "@/components/RezeptLink";
import { standNach, teilSchluessel, type TeilStand } from "@/lib/teilproduktion";

type Daten = {
  zeilen: AnlassZeile[];
  koepfe: Map<string, AnlassKopf>;
  zuteilung: Map<string, ZuteilungKurz>;
  rezepte: Map<string, { slug: string; status: string }>;
  /** Teilmengen pro Anlass und Komponente (teilSchluessel), Stand aus der Datenbank. */
  teile: Map<string, TeilStand>;
};

async function laden(): Promise<Daten> {
  const zeilen = await alleSeiten<AnlassZeile>((von, bis) =>
    supabase.from("produktion_checkliste_anlass").select("*").order("produktion_am").order("anlass_id").order("komponente_id").range(von, bis),
  );
  const ids = [...new Set(zeilen.flatMap((z) => (z.anlass_id ? [z.anlass_id] : [])))];
  const kompIds = [...new Set(zeilen.flatMap((z) => (z.komponente_id ? [z.komponente_id] : [])))];
  const rezeptIds = [...new Set(zeilen.flatMap((z) => (z.rezept_id ? [z.rezept_id] : [])))];
  const [k, zu, r, t] = await Promise.all([
    ids.length ? supabase.from("anlass").select("id, ort, gaeste, bemerkung").in("id", ids) : Promise.resolve({ data: [], error: null }),
    kompIds.length
      ? supabase.from("komponente_zuteilung").select("id, produktion, lager_0_2, lager_tk, lager_trocken, rezept_id").in("id", kompIds)
      : Promise.resolve({ data: [], error: null }),
    rezeptIds.length ? supabase.from("rezept").select("id, slug, status").in("id", rezeptIds) : Promise.resolve({ data: [], error: null }),
    ids.length ? supabase.from("teilproduktion_stand").select("*").in("anlass_id", ids) : Promise.resolve({ data: [], error: null }),
  ]);
  if (k.error) throw k.error;
  return {
    zeilen,
    koepfe: new Map(((k.data ?? []) as AnlassKopf[]).map((a) => [a.id, a])),
    zuteilung: new Map(((zu.data ?? []) as ZuteilungKurz[]).flatMap((z) => (z.id ? [[z.id, z] as const] : []))),
    rezepte: new Map(((r.data ?? []) as { id: string; slug: string; status: string }[]).map((x) => [x.id, { slug: x.slug, status: x.status }])),
    // Fehlt die View (Migration noch nicht eingespielt), ohne Teilmengen.
    teile: standNach(t.error ? [] : ((t.data ?? []) as TeilStand[])),
  };
}

/**
 * Produktionsliste «Kleinanlässe»: pro Kleinanlass alle Komponenten mit Menge, Konservierung, Status der Systemzuteilung,
 * Produktionstag und Haltbarkeit (View produktion_checkliste_anlass). Abhaken und Etiketten laufen im Küchenpass.
 */
export function KleinanlassProduktion({ umschalter }: { umschalter: ReactNode }) {
  const [daten, setDaten] = useState<Daten | undefined>(undefined);
  const [fehler, setFehler] = useState<string | null>(null);
  const [quelleFehler, setQuelleFehler] = useState<string | null>(null);
  const [wahl, setWahl] = useState<string | null>(() => (typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("anlass")));

  useEffect(() => {
    laden().then(setDaten, (e: Error) => setFehler(fehlerText(e)));
  }, []);

  const anlaesse = useMemo(() => passAnlaesse(daten?.zeilen ?? [], heuteZuerich()), [daten]);
  const anlass = anlaesse.find((a) => a.anlassId === wahl) ?? anlaesse[0] ?? null;
  const kopf = anlass ? daten?.koepfe.get(anlass.anlassId) : undefined;
  const zeilen = anlass?.zeilen ?? [];
  const offen = zeilen.filter((z) => z.art === "offen").length;
  const erledigt = zeilen.filter((z) => !!z.erledigt_am).length;
  const ohneHaltbarkeit = zeilen.filter((z) => z.art === "ok" && z.haltbarkeit_tage == null).length;
  const warten = fehler ? "–" : <Skeleton variant="zahl" />;

  /** Herkunft einer Zeile setzen (anlass_quelle); danach rechnet die Datenbank Produktion, Einkauf und Etiketten neu. */
  const quelleSetzen = async (z: AnlassZeile, w: QuelleWahl) => {
    if (!z.anlass_id || !z.komponente_id) return;
    setQuelleFehler(null);
    const r = await supabase.from("anlass_quelle").upsert({ anlass_id: z.anlass_id, komponente_id: z.komponente_id, quelle: quelleWert(w) });
    if (r.error) return setQuelleFehler(fehlerText(r.error));
    laden().then(setDaten, (e: Error) => setFehler(fehlerText(e)));
  };

  const waehlen = (id: string) => {
    setWahl(id);
    window.history.replaceState(null, "", `/produktion/?ansicht=anlaesse&anlass=${encodeURIComponent(id)}`);
  };

  return (
    <>
      <header className="pl-head">
        <div>
          <div className="pl-crumb">Produktion pro Anlass · Kleinanlässe</div>
          <h1 className="pl-h1">Produktionsliste{anlass ? ` – ${anlass.name}` : ""}</h1>
          {anlass ? (
            <div className="pl-sub">
              {anlassUnterzeile(anlass, kopf)} · Produktion {anlass.produktionAm ? formatDatum(anlass.produktionAm) : "[Datum]"}
            </div>
          ) : null}
        </div>
        <div className="pl-actions pl-print-hide">
          <Button icon="print" onClick={() => window.print()} disabled={!anlass}>Drucken / PDF</Button>
          {anlass ? <Button href={`/kueche/?ansicht=anlaesse&anlass=${encodeURIComponent(anlass.anlassId)}`}>Zum Küchenpass</Button> : null}
        </div>
      </header>

      <div className="pl-print-hide">{umschalter}</div>
      {fehler ? <Notice role="alert" title="Produktionsliste nicht geladen">{fehler}</Notice> : null}

      {anlaesse.length > 1 ? (
        <div className="pl-grid-3 pl-print-hide">
          <Select
            id="kleinanlass"
            label="Anlass"
            value={anlass?.anlassId ?? ""}
            onChange={waehlen}
            options={anlaesse.map((a) => ({ value: a.anlassId, label: `${a.name}${a.datum ? ` · ${formatDatum(a.datum)}` : ""}` }))}
          />
        </div>
      ) : null}

      {daten && !anlass ? (
        <EmptyState
          title="Kein Kleinanlass steht an"
          text="Kleinanlässe sind bestätigte Anlässe mit «Produktion pro Anlass». Sie fallen zwei Tage nach dem Anlass hier weg."
          actionLabel="Zu den Anlässen"
          href="/anlaesse/"
        />
      ) : null}

      {anlass || !daten ? (
        <div className="pl-grid-4">
          <KpiTile label="Komponenten" value={daten ? formatZahl(zeilen.length) : warten} detail={daten ? `${formatZahl(erledigt)} im Küchenpass erledigt` : undefined} />
          <KpiTile label="Produktionstag" value={anlass?.produktionAm ? formatDatum(anlass.produktionAm) : daten ? "[Datum]" : warten} detail="erster Service minus Vorlauf des Anlasses" />
          <KpiTile label="Systemzuteilung offen" value={daten ? formatZahl(offen) : warten} detail="ohne Zuteilung keine Haltbarkeit und keine Etiketten" />
          <KpiTile label="Gäste" value={kopf?.gaeste != null ? formatZahl(kopf.gaeste) : daten ? "[Gäste]" : warten} detail={kopf?.ort ?? undefined} />
        </div>
      ) : null}

      {anlass && offen + ohneHaltbarkeit > 0 ? (
        <div className="pl-print-hide">
          <Notice title={`${formatZahl(offen + ohneHaltbarkeit)} Komponente(n) noch ohne Systemzuteilung oder Haltbarkeit`}>
            Ohne Zuteilung und Haltbarkeit rechnet die Datenbank kein «haltbar bis», im Küchenpass gibt es keine Etiketten und die Packliste führt die
            Komponente unter «ohne Etikett». <a className="pl-link" href={`/systemzuteilung/?anlass=${encodeURIComponent(anlass.anlassId)}&von=produktion`}>In der Systemzuteilung erfassen</a>
          </Notice>
        </div>
      ) : null}

      {kopf?.bemerkung ? <Notice title="Bemerkung zum Anlass">{kopf.bemerkung}</Notice> : null}
      {quelleFehler ? <Notice role="alert" title="Herkunft nicht gespeichert">{quelleFehler}</Notice> : null}

      {anlass
        ? anlassNachKategorie(zeilen).map((g) => (
            <Card key={g.kategorie} title={g.kategorie} meta={`${g.zeilen.length} Komponente(n)`}>
              <DataTable
                columns={[
                  { key: "komponente", label: "Komponente", subKey: "konservierung" },
                  { key: "menge", label: "Menge", numeric: true },
                  {
                    key: "status",
                    label: "Status",
                    render: (r) => (
                      <>
                        {r.art ? <StatusPill status={r.artStatus as "warn" | "info"}>{r.art as string}</StatusPill> : <StatusPill status="ok">ok</StatusPill>}
                        {r.zuteilenHref ? <> <a className="pl-link pl-print-hide" href={r.zuteilenHref as string}>Zuteilen<span className="pl-sr"> – Systemzuteilung erfassen</span></a></> : null}
                      </>
                    ),
                  },
                  {
                    key: "quelle",
                    label: "Herkunft",
                    printHidden: true,
                    render: (r) =>
                      r.quelleWahl ? (
                        <Select
                          id={`quelle-${r.id as string}`}
                          label={<span className="pl-sr">Herkunft {r.name as string}</span>}
                          value={r.quelleWahl as string}
                          options={QUELLE_OPTIONEN}
                          onChange={(w) => void quelleSetzen(r.zeile as AnlassZeile, w as QuelleWahl)}
                        />
                      ) : (
                        "–"
                      ),
                  },
                  { key: "haltbar", label: "Haltbarkeit" },
                  { key: "zustaendig", label: "Zuständig" },
                  { key: "stand", label: "Küchenpass" },
                  { key: "herleitung", label: "Herleitung", detail: true, render: (r) => <span className="pl-small">{r.herleitung as string}</span> },
                ]}
                rows={g.zeilen.map((z) => {
                  const rezept = z.rezept_id ? daten?.rezepte.get(z.rezept_id) : undefined;
                  const teil = z.anlass_id && z.komponente_id ? daten?.teile.get(teilSchluessel({ art: "anlass", anlassId: z.anlass_id, anlass: "" }, z.komponente_id)) : undefined;
                  return {
                    id: `${z.komponente_id}-${z.einheit_total}`,
                    zeile: z,
                    name: z.komponente ?? "[Komponente]",
                    quelleWahl: quelleWahl(z),
                    komponente: <RezeptLink name={z.komponente ?? "[Komponente]"} slug={rezept?.slug} status={rezept?.status} />,
                    konservierung: passKonservierung(z.komponente_id ? daten?.zuteilung.get(z.komponente_id) : undefined),
                    menge: z.zeilen_ohne_menge ? "[Menge]" : formatMenge(z.menge, z.einheit_total ?? ""),
                    art: z.lager_ergebnis === "teilweise" ? "teilweise aus dem Lager" : artText(z.art),
                    artStatus: z.art === "offen" ? "warn" : "info",
                    zuteilenHref: z.komponente_id && z.anlass_id && zuteilungFehlt(z) ? zuteilungHref(z.komponente_id, z.anlass_id, "produktion") : null,
                    haltbar: anlassHaltbar(z),
                    zustaendig: z.zustaendig ?? "–",
                    stand: z.erledigt_am ? `erledigt ${formatDatum(z.produziert_am ?? null)}` : teil ? `teilweise: ${teil.stand_text}` : "offen",
                    herleitung: [
                      `${formatMenge(z.menge_bedarf ?? z.menge, z.einheit_total ?? "")} = Gäste × Anteil × Quantum aus der Menülinie (Produktionsliste pro Anlass)`,
                      z.zeilen_ohne_menge ? `${z.zeilen_ohne_menge} Zeile(n) ohne Quantum` : null,
                      anlass.produktionAm ? `Produktionstag ${formatDatum(anlass.produktionAm)}` : "Service ohne Datum",
                      z.haltbarkeit_tage != null ? `Haltbarkeit ${z.haltbarkeit_tage} Tag(e) aus der Systemzuteilung` : "Haltbarkeit fehlt",
                      lagerText(z, formatMenge),
                      z.lager_herleitung,
                      teil?.herleitung ?? null,
                    ]
                      .filter(Boolean)
                      .join("; "),
                  };
                })}
              />
            </Card>
          ))
        : null}

      {anlass ? (
        <p className="pl-small">
          Kleinanlässe laufen nicht in den Wellen der Saison. Sie werden für sich produziert, am Produktionstag vor dem ersten Service.
          Abhaken und Etiketten im Küchenpass, Einkauf unter «Einkauf für» den Anlass wählen. Liegt genug freier und bis zum Anlass
          haltbarer Bestand im Lager (nicht für Wellen oder andere Anlässe verplant), kommt die Komponente aus dem Lager: keine Produktion,
          kein Einkauf. Unter «Herkunft» lässt sich das pro Zeile übersteuern.
        </p>
      ) : null}
    </>
  );
}
