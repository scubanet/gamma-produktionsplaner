"use client";

// Packliste mit Gesamtgewicht (Dominik 30.12.2026): ein Blatt pro Palette oder Rollwagen, eines am Wagen, eines für den Transport.
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button, DataTable, EmptyState, Notice, QrBild, Skeleton, type DataTableColumn } from "@/lib/planer";
import { supabase } from "@/lib/supabase";
import { fehlerText } from "@/lib/fehler";
import { formatDatum, formatMengeLesbar, formatZahl } from "@/lib/format";
import { gesamtgewicht, lagerungText, type Auswahl, type Inhalt, type Lieferkiste, type Summe } from "@/lib/lieferung";
import { qrMatrix } from "@/lib/qr";

type Daten = { lieferung: Auswahl | null; kisten: Lieferkiste[]; inhalt: Inhalt[]; summe: Summe | null };
type Zeile = { id: string; kiste: string; lagerung: string; inhalt: Inhalt[]; gewicht: string };

const spalten: DataTableColumn[] = [
  { key: "da", label: "Da", render: () => <span className="pl-druckliste__haken" /> },
  { key: "kiste", label: "Kiste", render: (r) => <b>{r.kiste as string}</b> },
  { key: "lagerung", label: "Lagerung" },
  { key: "inhalt", label: "Inhalt", render: (r) => (r.inhalt as Inhalt[]).map((i) => <div key={i.position}>{`${i.name}${i.beutel ? `, ${formatZahl(i.beutel)} Beutel` : ""}`}</div>) },
  { key: "menge", label: "Menge", numeric: true, render: (r) => (r.inhalt as Inhalt[]).map((i) => <div key={i.position}>{formatMengeLesbar(i.menge, i.einheit)}</div>) },
  { key: "gewicht", label: "Gewicht mit Kiste", numeric: true },
];

function Blatt({ t, d, umbruch }: { t: Lieferkiste; d: Daten; umbruch: boolean }) {
  const drin = (id: string | null) => d.inhalt.filter((i) => i.kiste_id === id);
  const zeilen: Zeile[] = [
    ...(t.traeger ? d.kisten.filter((k) => k.auf_traeger_id === t.kiste_id) : [t]).map((k) => ({ id: k.kiste_id!, kiste: String(k.nummer), lagerung: lagerungText(k.lagerung), inhalt: drin(k.kiste_id), gewicht: gesamtgewicht(k) })),
    // Lose Ware auf dem Rollwagen: eine Zeile pro Produkt, zum einzeln Abhaken.
    ...(t.traeger ? drin(t.kiste_id).map((i) => ({ id: i.position!, kiste: "lose", lagerung: i.tk ? "TK" : "", inhalt: [i], gewicht: i.gewicht_kg === null ? "[Gewicht]" : `${formatZahl(i.gewicht_kg, 1)} kg` })) : []),
  ];
  return (
    <section className={umbruch ? "pl-stack pl-packblatt pl-print-umbruch" : "pl-stack pl-packblatt"}>
      <div className="pl-packblatt__kopf">
        <div>
          <h2 className="pl-h1 pl-h1--name">{`Packliste · ${t.titel}`}</h2>
          <p>{[d.lieferung?.anlaesse, (d.lieferung?.services ?? []).join(", ")].filter(Boolean).join(" · ")}<br />{[formatDatum(d.lieferung?.datum ?? null), d.lieferung?.ort ?? "[Ort]"].join(" · ")}</p>
          <div className="pl-small">Gesamtgewicht</div>
          <div className="pl-packblatt__gewicht">{gesamtgewicht(t)}</div>
          {t.traeger ? <div className="pl-small">{[t.tk_kg ? `TK ${formatZahl(t.tk_kg, 1)} kg` : "", t.gekuehlt_kg ? `Gekühlt ${formatZahl(t.gekuehlt_kg, 1)} kg` : ""].filter(Boolean).join(" · ")}</div> : null}
        </div>
        {t.empfang_token && t.fertig_am ? (
          <div className="pl-packblatt__qr"><QrBild matrix={qrMatrix(`https://gamma.atoll-os.com/empfang/#${t.empfang_token}`)} label="QR-Code für den Empfang" /><div className="pl-small">Beim Empfang scannen</div></div>
        ) : null}
      </div>
      {t.traeger && !t.fertig_am ? <Notice title="Noch nicht fertig">Der Inhalt kann sich noch ändern. Den QR-Code für den Empfang gibt es nach «fertig».</Notice> : null}
      <DataTable columns={spalten} rows={zeilen} />
      <p className="pl-small">{`Gewicht: ${t.herleitung}`}</p>
    </section>
  );
}

function Seite() {
  const q = useSearchParams();
  const [t, l] = [q.get("t"), q.get("l")];
  const [d, setD] = useState<Daten | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);

  useEffect(() => {
    let gilt = true;
    void (async () => {
      try {
        let id = l;
        if (!id && t) {
          const r = await supabase.from("lieferung_kiste").select("lieferung_id").eq("kiste_id", t).maybeSingle();
          if (r.error) throw r.error;
          id = r.data?.lieferung_id ?? null;
        }
        if (!id) return gilt && setD({ lieferung: null, kisten: [], inhalt: [], summe: null });
        const [a, k, i, s] = await Promise.all([
          supabase.from("lieferung_auswahl").select("*").eq("lieferung_id", id).maybeSingle(),
          supabase.from("lieferung_kiste").select("*").eq("lieferung_id", id).order("lagerung", { ascending: false, nullsFirst: false }).order("nummer"),
          supabase.from("lieferung_inhalt").select("*").eq("lieferung_id", id).order("name"),
          supabase.from("lieferung_summe").select("*").eq("lieferung_id", id).maybeSingle(),
        ]);
        const e = a.error ?? k.error ?? i.error ?? s.error;
        if (e) throw e;
        if (gilt) setD({ lieferung: a.data, kisten: k.data ?? [], inhalt: i.data ?? [], summe: s.data });
      } catch (e) {
        if (gilt) setFehler(fehlerText(e as Error));
      }
    })();
    return () => {
      gilt = false;
    };
  }, [t, l]);

  const blaetter = (d?.kisten ?? []).filter((k) => (t ? k.kiste_id === t : !k.auf_traeger_id && (k.kisten || k.positionen)));
  const lieferung = d?.kisten[0]?.lieferung_id ?? l;
  return (
    <>
      <header className="pl-head">
        <div>
          <div className="pl-crumb pl-print-hide"><a href={lieferung ? `/packen/?l=${lieferung}` : "/packen/"}>Packen</a></div>
          <h1 className="pl-h1 pl-print-hide">Packliste</h1>
          {!t && d?.summe ? <div className="pl-lead">{`Ganze Lieferung: ${gesamtgewicht(d.summe)}`}</div> : null}
        </div>
        <div className="pl-actions pl-print-hide">
          <Button href={lieferung ? `/packen/?l=${lieferung}` : "/packen/"}>Weiter packen</Button>
          <Button variant="primary" icon="print" disabled={!blaetter.length} onClick={() => window.print()}>Drucken</Button>
        </div>
      </header>
      {t && blaetter.length ? <p className="pl-small pl-print-hide">Zweimal drucken: ein Blatt an den Wagen, eines für den Transport.</p> : null}
      {fehler ? <Notice role="alert" title="Packliste nicht geladen">{fehler}</Notice> : null}
      {!d ? (fehler ? null : <Skeleton variant="zeile" label="Packliste wird geladen" />) : blaetter.length ? blaetter.map((b, i) => <Blatt key={b.kiste_id} t={b} d={d} umbruch={i > 0} />) : <EmptyState title="Noch nichts gepackt" href={lieferung ? `/packen/?l=${lieferung}` : "/packen/"} actionLabel="Zum Packen" />}
    </>
  );
}

export default function Packliste() {
  return (
    <Suspense fallback={<Skeleton variant="zeile" label="Packliste wird geladen" />}>
      <Seite />
    </Suspense>
  );
}
