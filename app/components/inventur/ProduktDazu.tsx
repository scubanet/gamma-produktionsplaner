"use client";

import { useEffect, useMemo, useState } from "react";
import { Button, Card, ItemList, Select, TextField } from "@/lib/planer";
import { supabase } from "@/lib/supabase";
import { alleSeiten } from "@/lib/seiten";
import { suchen } from "@/lib/suche";
import { produktCode } from "@/lib/lager";
import { formatMengeLesbar } from "@/lib/format";
import { anzahlLesen, zahlLesen, type BeutelStand } from "@/lib/inventur";

type Produkt = { id: string; nr: number; name: string };
const wert = (e: unknown) => (e as { target: HTMLInputElement }).target.value;

/** Ein Produkt zählen, das an diesem Ort liegt, aber nicht auf der Liste steht. */
export default function ProduktDazu({ stand, onZaehlen, onFertig }: {
  stand: BeutelStand[];
  onZaehlen: (p: { id: string; name: string }, einheit: string, inhalt: number, anzahl: number) => void;
  onFertig: () => void;
}) {
  const [produkte, setProdukte] = useState<Produkt[] | null>(null);
  const [suche, setSuche] = useState("");
  const [produkt, setProdukt] = useState<Produkt | null>(null);
  const [groesse, setGroesse] = useState("");
  const [einheit, setEinheit] = useState("kg");
  const [inhalt, setInhalt] = useState("");
  const [anzahl, setAnzahl] = useState("");
  useEffect(() => {
    let gilt = true;
    alleSeiten<Produkt>((von, bis) => supabase.from("produkt").select("id, nr, name").order("name").order("id").range(von, bis)).then(
      (p) => gilt && setProdukte(p),
      // Ohne Netz bleiben die Produkte, die an Lager sind.
      () => gilt && setProdukte([...new Map(stand.map((b) => [b.produkt_id, { id: b.produkt_id ?? "", nr: Number((b.produkt_code ?? "P0").slice(1)), name: b.produkt ?? "" }])).values()]),
    );
    return () => {
      gilt = false;
    };
    // Nur beim Öffnen laden.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const treffer = useMemo(() => (suche.trim().length < 2 ? [] : suchen(produkte ?? [], suche, (p) => [p.name, produktCode(p.nr)]).slice(0, 12)), [produkte, suche]);
  const groessen = produkt ? stand.filter((b) => b.produkt_id === produkt.id) : [];
  const bekannt = groessen.find((b) => `${b.einheit}|${b.inhalt}` === groesse);
  const menge = bekannt ? bekannt.inhalt : zahlLesen(inhalt);
  const n = anzahlLesen(anzahl);

  if (!produkt)
    return (
      <Card title="Weiteres Produkt an diesem Ort" actions={<Button onClick={onFertig}>Schliessen</Button>}>
        <div className="pl-stack">
          <TextField id="inventur-produkt" type="search" label="Produkt suchen" value={suche} onChange={(e) => setSuche(wert(e))} autoComplete="off" hint={produkte === null ? "Produkte werden geladen" : "Name oder Nummer, mindestens 2 Zeichen"} />
          {treffer.length ? (
            <ItemList label="Produkte" groups={[{ items: treffer.map((p) => ({ id: p.id, label: p.name, sub: produktCode(p.nr) })) }]} onSelect={(id) => {
              const p = treffer.find((x) => x.id === id) ?? null;
              const g = stand.find((b) => b.produkt_id === id);
              setProdukt(p);
              setGroesse(g ? `${g.einheit}|${g.inhalt}` : "");
            }} />
          ) : suche.trim().length >= 2 && produkte ? <p className="pl-small">Kein Produkt gefunden.</p> : null}
        </div>
      </Card>
    );
  return (
    <Card title={produkt.name} meta={produktCode(produkt.nr)} actions={<Button onClick={() => setProdukt(null)}>Anderes Produkt</Button>}>
      <form className="pl-stack" onSubmit={(e) => {
        e.preventDefault();
        if (n === null || !menge) return;
        onZaehlen(produkt, bekannt?.einheit ?? einheit, menge, n);
        onFertig();
      }}>
        {groessen.length ? (
          <Select id="inventur-groesse" label="Grösse des Beutels" value={groesse} onChange={setGroesse}
            options={[...groessen.map((b) => ({ value: `${b.einheit}|${b.inhalt}`, label: formatMengeLesbar(b.inhalt, b.einheit) })), { value: "", label: "Andere Grösse" }]} />
        ) : null}
        {bekannt ? null : (
          <div className="pl-actions pl-actions--unten">
            <TextField id="inventur-inhalt" label="Inhalt pro Beutel" numeric value={inhalt} onChange={(e) => setInhalt(wert(e))} autoComplete="off" />
            <Select id="inventur-einheit" label="Einheit" value={einheit} onChange={setEinheit} options={["kg", "l", "Stk"].map((x) => ({ value: x, label: x }))} />
          </div>
        )}
        <TextField id="inventur-anzahl" label="Beutel an diesem Ort" numeric value={anzahl} onChange={(e) => setAnzahl(wert(e))} autoComplete="off" />
        <div className="pl-actions"><Button variant="primary" type="submit" disabled={n === null || !menge}>Speichern</Button></div>
      </form>
    </Card>
  );
}
