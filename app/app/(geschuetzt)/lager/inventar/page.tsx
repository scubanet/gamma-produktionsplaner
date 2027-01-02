"use client";

import { useEffect, useMemo, useState } from "react";
import { Button, DataTable, EmptyState, KpiTile, Notice, SegmentedControl, Select, Skeleton, TextField, type DataTableColumn } from "@/lib/planer";
import { supabase } from "@/lib/supabase";
import { fehlerText } from "@/lib/fehler";
import { formatDatum, formatGezaehlt, formatZahl } from "@/lib/format";
import { inventarAuswahl, inventarGruppen, monat, type Anzeige } from "@/lib/inventar";
import { inventarLaden, type Inventar } from "@/lib/inventar-laden";
import { anz, type Inventur } from "@/lib/inventur";
import { inventarExcel } from "@/lib/inventur-excel";
import { heuteSchweiz } from "@/lib/lager";
import { suchen } from "@/lib/suche";

const chf = (r: Record<string, unknown>, feld: "preis" | "wert") => (r[feld] !== null ? formatZahl(r[feld] as number, 2) : r.menge ? "[Preis]" : "–");
const spalten: DataTableColumn[] = [
  { key: "bezeichnung", label: "Produkt", subKey: "unterzeile" },
  { key: "orte", label: "Lagerorte", render: (r) => (r.orte as string | null) ?? "–" },
  { key: "menge", label: "Menge", numeric: true, render: (r) => (r.menge === null ? "–" : `${formatGezaehlt(r.menge as number)} ${r.einheit as string}`) },
  { key: "preis", label: "Preis CHF", numeric: true, render: (r) => chf(r, "preis") },
  { key: "wert", label: "Wert CHF", numeric: true, render: (r) => chf(r, "wert") },
  { key: "herleitung", label: "Herleitung", detail: true },
];

export default function InventarSeite() {
  const [inventuren, setInventuren] = useState<Inventur[] | null>(null);
  const [wahl, setWahl] = useState("");
  const [geladen, setGeladen] = useState<(Inventar & { id: string }) | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [anzeige, setAnzeige] = useState<Anzeige>("gezaehlt");
  const [suche, setSuche] = useState("");
  const [laeuft, setLaeuft] = useState(false);

  useEffect(() => {
    let gilt = true;
    supabase.from("inventur").select("*").is("verworfen_am", null).then(({ data, error }) => {
      if (!gilt) return;
      if (error) setFehler(fehlerText(error));
      else setInventuren(data);
    });
    return () => {
      gilt = false;
    };
  }, []);

  const auswahl = useMemo(() => inventarAuswahl(inventuren ?? []), [inventuren]);
  const inventur = inventuren?.find((i) => i.id === (wahl || auswahl[0]?.value));
  useEffect(() => {
    if (!inventur) return;
    let gilt = true;
    inventarLaden(inventur).then(
      (d) => {
        if (!gilt) return;
        setGeladen({ ...d, id: inventur.id });
        setFehler(null);
      },
      (e) => gilt && setFehler(fehlerText(e)),
    );
    return () => {
      gilt = false;
    };
  }, [inventur]);

  const daten = geladen && geladen.id === inventur?.id ? geladen : null;
  const gruppen = useMemo(() => {
    const treffer = new Set(suchen(daten?.zeilen ?? [], suche, (z) => [z.bezeichnung, z.code, z.gruppe, z.orte]));
    return inventarGruppen(daten?.zeilen ?? [], anzeige, (z) => treffer.has(z));
  }, [daten, anzeige, suche]);
  const offen = daten ? daten.zeilen.filter((z) => z.menge === null).length : 0;

  async function excel() {
    if (!inventur || !daten) return;
    setLaeuft(true);
    try {
      await inventarExcel({ name: inventur.name, stichtag: inventur.stichtag, gebucht: !!inventur.gebucht_am }, daten.zeilen, daten.summen);
    } catch (e) {
      setFehler(fehlerText(e));
    } finally {
      setLaeuft(false);
    }
  }

  const kachel = (art: string, label: string) => {
    const s = daten?.summen.find((x) => x.art === art);
    const teile = s ? [anz(s.gezaehlt ?? 0, "Position gezählt", "Positionen gezählt"), ...(s.ohne_preis ? [`${formatZahl(s.ohne_preis)} ohne Preis, nicht im Wert`] : [])] : [];
    return <KpiTile label={label} value={!daten ? <Skeleton variant="zahl" /> : !s?.gezaehlt ? "–" : s.wert === null ? "[Preis]" : formatZahl(s.wert, 2)} detail={teile.join(", ") || "nichts gezählt"} />;
  };

  return (
    <>
      <header className="pl-head">
        <div>
          <div className="pl-crumb"><a href="/lager/">Lager</a></div>
          <h1 className="pl-h1">{inventur ? `Inventar ${monat(inventur.stichtag)}` : "Inventar"}</h1>
          <div className="pl-sub">
            {inventur
              ? `Stichtag ${formatDatum(inventur.stichtag)}, ${inventur.gebucht_am ? `gebucht am ${formatDatum(heuteSchweiz(new Date(inventur.gebucht_am)))}` : "Entwurf, noch nicht gebucht"}.`
              : "Gezählte Ware mit Menge und Warenwert, ein Inventar pro Inventur."}
          </div>
        </div>
        <div className="pl-actions pl-print-hide">
          <Button onClick={() => void excel()} disabled={!daten || laeuft}>Excel</Button>
          <Button variant="primary" icon="print" onClick={() => window.print()} disabled={!daten || !gruppen.length}>Drucken</Button>
        </div>
      </header>

      {fehler ? <Notice role="alert" title="Es gab ein Problem">{fehler}</Notice> : null}

      {inventuren && !inventur ? (
        <EmptyState title="Noch kein Inventar" text="Ein Inventar entsteht, wenn eine Inventur gestartet und gezählt wird." href="/scannen/inventur/" actionLabel="Zur Inventur" />
      ) : inventur ? (
        <>
          <div className="pl-filter pl-print-hide">
            <div className="pl-filter__zeile">
              <Select id="inventar-monat" label="Monat" value={inventur.id} onChange={setWahl} options={auswahl} />
              <TextField id="inventar-suche" type="search" label="Suchen" value={suche} onChange={(e) => setSuche((e as { target: HTMLInputElement }).target.value)} placeholder="Produkt, Lieferant oder Lagerort" autoComplete="off" />
              <SegmentedControl label="Anzeigen" value={anzeige} onChange={(v) => setAnzeige(v as Anzeige)} options={[{ value: "gezaehlt", label: "Gezählt" }, { value: "nicht_gezaehlt", label: "Nicht gezählt" }, { value: "alle", label: "Alle" }]} />
            </div>
          </div>
          <div className="pl-grid-4 pl-inventar-summen">
            {kachel("beutel", "Warenwert CHF, Eigenproduktion")}
            {kachel("zukauf", "Warenwert CHF, Zukauf und Rohware")}
            <KpiTile label="Nicht gezählt" value={daten ? formatZahl(offen) : <Skeleton variant="zahl" />} detail="Positionen mit Bestand im Planer, ohne Zählung" />
          </div>
          {!inventur.gebucht_am ? (
            <div className="pl-print-hide">
              <Notice role="status" tone="info" title="Entwurf">
                Mengen und Preise können sich noch ändern. Fest wird das Inventar, wenn ein Admin die Inventur bucht. <a href="/scannen/inventur/">Zur Inventur</a>
              </Notice>
            </div>
          ) : null}
          {daten ? (
            gruppen.length ? (
              <div className="pl-stack pl-inventar">
                {gruppen.map((g) => (
                  <section key={g.art} className="pl-stack">
                    <h2 className="pl-section-title">{`${g.titel} · ${formatZahl(g.zeilen.length)}`}</h2>
                    <DataTable columns={spalten} rows={g.zeilen.map((z, n) => ({ ...z, id: `${g.art}-${n}`, unterzeile: [z.code, z.gruppe].filter(Boolean).join(" · ") }))} />
                  </section>
                ))}
              </div>
            ) : (
              <EmptyState title="Keine Positionen für diese Auswahl" />
            )
          ) : fehler ? null : (
            <Skeleton variant="zeile" label="Inventar wird geladen" />
          )}
        </>
      ) : fehler ? null : (
        <Skeleton variant="zeile" label="Inventare werden geladen" />
      )}
    </>
  );
}
