"use client";

import { useState } from "react";
import { Button, Dialog, SegmentedControl, TextField } from "@/lib/planer";
import { DruckZustand } from "@/components/DruckZustand";
import { supabase } from "@/lib/supabase";
import { fehlerText } from "@/lib/fehler";
import { zahlLesen, type Antwort } from "@/lib/lieferung";

const wert = (e: unknown) => (e as { target: HTMLInputElement }).target.value;

/** Kisten-Etiketten auf Vorrat (Dominik 30.12.2026): im Voraus drucken und an die leeren IFCOs hängen. */
export default function VorratDialog({ offen, onZu }: { offen: boolean; onZu: () => void }) {
  const [lagerung, setLagerung] = useState("gekuehlt");
  const [anzahl, setAnzahl] = useState("20");
  const [nummer, setNummer] = useState("");
  const [meldung, setMeldung] = useState("");
  const [laeuft, setLaeuft] = useState(false);
  const n = zahlLesen(anzahl, true);
  const nr = zahlLesen(nummer, true);
  const gueltig = n !== null && n >= 1 && n <= 100;

  async function senden(was: PromiseLike<{ data: unknown; error: { message: string } | null }>) {
    setLaeuft(true);
    const r = await was;
    setLaeuft(false);
    setMeldung(r.error ? `Nicht gedruckt: ${fehlerText(r.error)}` : (r.data as Antwort).meldung);
  }

  return (
    <Dialog open={offen} title="Kisten-Etiketten auf Vorrat" onClose={onZu} actions={<Button onClick={onZu}>Schliessen</Button>}>
      <div className="pl-stack">
        <p>Neutral, mit Nummer und QR-Code. An die leeren IFCOs hängen; beim Packen nur noch scannen. Kommt die Kiste zurück, gilt das Etikett wieder.</p>
        <DruckZustand />
        <SegmentedControl label="Stapel" value={lagerung} onChange={setLagerung} options={[{ value: "gekuehlt", label: "Gekühlt" }, { value: "tk", label: "TK" }]} />
        <TextField id="vorrat-anzahl" label="Anzahl" numeric value={anzahl} invalid={!gueltig} hint="1 bis 100" onChange={(e) => setAnzahl(wert(e))} />
        <Button variant="primary" icon="print" disabled={laeuft || !gueltig} onClick={() => void senden(supabase.rpc("kistenetiketten_drucken", { p_lagerung: lagerung, p_anzahl: n ?? 0 }))}>
          {`${gueltig ? n : "–"} Etiketten ${lagerung === "tk" ? "TK" : "gekühlt"} drucken`}
        </Button>
        <TextField id="vorrat-nummer" label="Beschädigt? Nummer nochmals drucken" numeric value={nummer} onChange={(e) => setNummer(wert(e))} />
        <Button icon="print" disabled={laeuft || nr === null} onClick={() => void senden(supabase.rpc("kistenetikett_nochmals", { p_nummer: nr ?? 0 }))}>Nochmals drucken</Button>
        <p className="pl-small" role="status">{meldung}</p>
      </div>
    </Dialog>
  );
}
