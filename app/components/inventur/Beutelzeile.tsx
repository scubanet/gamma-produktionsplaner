"use client";

import { useState } from "react";
import { Button, Card, StatusPill, TextField } from "@/lib/planer";
import { formatMengeLesbar, formatZahl } from "@/lib/format";
import { anzahlLesen, type Position } from "@/lib/inventur";

/** Eine Position zählen: «Stimmt» bestätigt den Bestand, sonst mit − und + oder Eintippen die richtige Zahl setzen. */
export default function Beutelzeile({ p, gesperrt, onZaehlen, onZurueck }: { p: Position; gesperrt: boolean; onZaehlen: (n: number) => void; onZurueck?: () => void }) {
  const [entwurf, setEntwurf] = useState<string | null>(null);
  const text = entwurf ?? String(p.erwartet);
  const n = anzahlLesen(text);
  const fertig = p.hier !== null && (entwurf === null || n === p.hier);
  const vorschlag = Math.max(p.soll - p.andere, 0);
  const setzen = (x: number) => setEntwurf(String(Math.max(0, Math.min(5000, x))));
  const teile = [
    `${formatMengeLesbar(p.inhalt, p.einheit)} pro Beutel`,
    `im System ${formatZahl(p.soll)}`,
    p.andere ? `an anderen Orten gezählt ${formatZahl(p.andere)}` : "",
    p.gescannt ? `${formatZahl(p.gescannt)} gescannt` : "",
    p.abgelaufen ? `${formatZahl(p.abgelaufen)} abgelaufen` : "",
  ];
  return (
    <Card
      title={p.produkt}
      meta={teile.filter(Boolean).join(" · ")}
      actions={p.hier !== null ? <StatusPill status={p.hier === vorschlag ? "ok" : "warn"}>{`${formatZahl(p.hier)} gezählt${p.wartet ? ", wartet" : ""}`}</StatusPill> : undefined}
    >
      <div className="pl-stack">
      <div className="pl-zaehler">
        <Button ariaLabel={`${p.produkt}: einer weniger`} disabled={!n} onClick={() => setzen((n ?? 0) - 1)}>−</Button>
        <TextField id={`z-${p.schluessel}`} label="Beutel" numeric value={text} invalid={n === null} autoComplete="off" onChange={(e) => setEntwurf((e as { target: HTMLInputElement }).target.value)} />
        <Button ariaLabel={`${p.produkt}: einer mehr`} onClick={() => setzen((n ?? 0) + 1)}>+</Button>
        <Button
          variant={fertig ? "secondary" : "primary"}
          disabled={gesperrt || n === null || fertig}
          ariaLabel={`${p.produkt}: ${text} Beutel ${n === vorschlag ? "stimmt" : "speichern"}`}
          onClick={() => {
            if (n === null) return;
            onZaehlen(n);
            setEntwurf(null);
          }}
        >
          {fertig ? "Gezählt" : n === vorschlag ? "Stimmt" : "Speichern"}
        </Button>
      </div>
      {onZurueck && p.zaehlungId ? <div className="pl-actions"><Button ariaLabel={`${p.produkt}: Zählung zurücknehmen`} onClick={onZurueck}>Zählung zurücknehmen</Button></div> : null}
      </div>
    </Card>
  );
}
