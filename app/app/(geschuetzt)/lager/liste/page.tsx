"use client";

import { useEffect, useMemo, useState } from "react";
import { Button, DataTable, EmptyState, Notice, Select, Skeleton, type DataTableColumn } from "@/lib/planer";
import { PatisserieHinweis, usePatisserie } from "@/components/Patisserie";
import { useLagerorte } from "@/components/useLagerorte";
import { supabase } from "@/lib/supabase";
import { alleSeiten } from "@/lib/seiten";
import { fehlerText } from "@/lib/fehler";
import { formatDatum, formatGezaehlt, formatMengeLesbar, formatZahl } from "@/lib/format";
import { lagerliste, type Einheit, type Zukauf } from "@/lib/lager";
import { ohnePatisserie } from "@/lib/patisserie";

// Lagerliste zum Drucken (Wunsch Dominik 30.12.2026): pro Lagerort ein Blatt, zum Abhaken und um Fehlbestände von Hand
// zu notieren. Gebucht wird damit nichts.
const LEERZEILEN = 4;
const linie = () => <span className="pl-druckliste__linie" />;

const spalten: DataTableColumn[] = [
  { key: "stimmt", label: "Da", render: () => <span className="pl-druckliste__haken" /> },
  { key: "produkt", label: "Produkt", subKey: "produkt_code", render: (r) => (r.leer ? linie() : (r.produkt as string)) },
  { key: "inhalt", label: "Beutel zu", numeric: true, render: (r) => (r.leer ? linie() : formatMengeLesbar(r.inhalt as number | null, r.einheit as string | null)) },
  { key: "beutel", label: "Bestand", numeric: true, render: (r) => (r.leer ? null : <b>{formatZahl(r.beutel as number)}</b>) },
  {
    key: "bis",
    label: "Frühestes Datum",
    numeric: true,
    render: (r) =>
      r.leer ? null : (
        <>
          {formatDatum(r.bis as string | null)}
          {r.abgelaufen ? <span className="pl-sub">{`${formatZahl(r.abgelaufen as number)} abgelaufen`}</span> : null}
        </>
      ),
  },
  { key: "gezaehlt", label: "Gezählt", render: linie },
  { key: "bemerkung", label: "Fehlt, Bemerkung", render: linie },
];

// Zukauf: gleiche sieben Spalten, damit beide Tabellen auf dem Blatt bündig stehen.
const zukaufSpalten: DataTableColumn[] = [
  spalten[0],
  { key: "produkt", label: "Zukauf", subKey: "lieferant", render: (r) => (r.leer ? linie() : (r.produkt as string)) },
  { key: "einheit", label: "Einheit", render: (r) => (r.leer ? linie() : (r.einheit as string)) },
  { key: "menge", label: "Menge", numeric: true, render: (r) => (r.leer ? null : <b>{formatGezaehlt(r.menge as number | null)}</b>) },
  { key: "gezaehlt_am", label: "Gezählt am", numeric: true, render: (r) => (r.leer ? null : formatDatum(r.gezaehlt_am as string | null)) },
  spalten[5],
  spalten[6],
];

const leerzeilen = () => Array.from({ length: LEERZEILEN }, (_, n) => ({ id: `leer-${n}`, leer: true }));

export default function Lagerliste() {
  const [einheiten, setEinheiten] = useState<Einheit[] | null>(null);
  const [zukauf, setZukauf] = useState<Zukauf[] | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [ort, setOrt] = useState("");
  const orte = useLagerorte();
  const pat = usePatisserie();

  useEffect(() => {
    let gilt = true;
    alleSeiten<Einheit>((von, bis) => supabase.from("lager_einheit").select("*").eq("zustand", "im_lager").order("verbrauchen_bis").order("seriennummer").range(von, bis)).then(
      (e) => gilt && setEinheiten(e),
      (e: Error) => gilt && setFehler(fehlerText(e)),
    );
    alleSeiten<Zukauf>((von, bis) => supabase.from("lager_zukauf").select("*").order("id").range(von, bis)).then(
      (z) => gilt && setZukauf(z),
      (e: Error) => gilt && setFehler(fehlerText(e)),
    );
    return () => {
      gilt = false;
    };
  }, []);

  const sichtbar = useMemo(() => ohnePatisserie(einheiten ?? [], pat.zeigen, (z) => pat.produkt(z.produkt_id)), [einheiten, pat]);
  const alle = useMemo(() => lagerliste(sichtbar, orte ?? [], zukauf ?? []), [sichtbar, orte, zukauf]);
  const gruppen = alle.filter((g) => !ort || g.ort === ort);
  const bereit = einheiten && orte && zukauf;

  return (
    <>
      <header className="pl-head">
        <div>
          <div className="pl-crumb"><a href="/lager/">Lager</a></div>
          <h1 className="pl-h1">Lagerliste</h1>
          <div className="pl-sub">Abhaken, was da ist. Stimmt die Zahl nicht: gezählte Menge und Bemerkung eintragen. Leere Zeilen für alles, was nicht auf der Liste steht. Gepackte Kisten zählen nicht dazu. Beim Zukauf steht die Menge der letzten Zählung; was seither verbraucht oder geliefert wurde, ist nicht eingerechnet.</div>
        </div>
        <div className="pl-actions pl-print-hide">
          <Button href="/scannen/inventur/">Auf dem iPad zählen</Button>
          <Button variant="primary" icon="print" onClick={() => window.print()} disabled={!bereit || !gruppen.length}>Drucken</Button>
        </div>
      </header>

      {fehler ? <Notice role="alert" title="Lagerliste nicht geladen">{fehler}</Notice> : null}
      <PatisserieHinweis anzahl={(einheiten?.length ?? 0) - sichtbar.length} was={["Beutel", "Beutel"]} />

      <div className="pl-grid-4 pl-print-hide">
        <Select
          id="lagerliste-ort"
          label="Lagerort"
          value={ort}
          onChange={setOrt}
          hint="Pro Lagerort ein eigenes Blatt."
          options={[{ value: "", label: "Alle Lagerorte" }, ...[...new Map(alle.map((g) => [g.ort, g.ort === "ohne" ? "Ohne Lagerort" : g.name]))].map(([value, label]) => ({ value, label }))]}
        />
      </div>

      {bereit ? (
        gruppen.length ? (
          <div className="pl-stack pl-druckliste">
            {gruppen.map((g, i) => (
              <section key={g.name} className={i ? "pl-stack pl-print-umbruch" : "pl-stack"}>
                <h2 className="pl-mep-rubrik">{[g.name, g.zeilen.length ? `${formatZahl(g.zeilen.reduce((n, z) => n + z.beutel, 0))} Beutel` : null, g.zukauf.length ? `${formatZahl(g.zukauf.length)} × Zukauf` : null].filter(Boolean).join(" · ")}</h2>
                {g.zeilen.length ? <DataTable columns={spalten} rows={[...g.zeilen, ...leerzeilen()]} /> : null}
                {g.zukauf.length ? <DataTable columns={zukaufSpalten} rows={[...g.zukauf, ...leerzeilen()]} /> : null}
              </section>
            ))}
          </div>
        ) : (
          <EmptyState title="Nichts im Lager" href="/lager/" actionLabel="Zum Lager" />
        )
      ) : fehler ? null : (
        <Skeleton variant="zeile" label="Lagerliste wird geladen" />
      )}
    </>
  );
}
