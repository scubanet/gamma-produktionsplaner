"use client";

import { useState } from "react";
import { Button, StatusPill, TextField } from "@/lib/planer";
import { formatMengeLesbar } from "@/lib/format";
import { fehltWenig, positionText, zahlLesen, type Lieferposition } from "@/lib/lieferung";

/**
 * Ein Produkt zum Packen: vorgeschlagen ist, was noch fehlt; ein Tipp bucht es ins Ziel. Mit − und + oder Eintippen weniger
 * oder mehr nehmen. Unverändert geht keine Zahl mit (null = was noch fehlt), damit ein doppelter Tipp nichts doppelt bucht.
 */
export default function Packzeile({ p, ort, ziel, gesperrt, onPacken }: { p: Lieferposition; /** Lagerort in der Zeile zeigen, wenn die Überschrift ihn nicht nennt. */ ort?: boolean; ziel: string | null; gesperrt: boolean; onPacken: (dazu: number | null) => void }) {
  const [entwurf, setEntwurf] = useState<string | null>(null);
  const beutel = p.art === "beutel";
  const vorschlag = beutel ? p.beutel_noetig : p.soll === null ? null : Math.max(p.soll - p.ist, 0);
  const text = entwurf ?? (vorschlag === null ? "" : String(vorschlag));
  const n = zahlLesen(text, beutel);
  const setzen = (x: number) => setEntwurf(String(Math.max(0, beutel ? Math.min(x, p.lager_beutel) : x)));
  const leer = beutel && !p.lager_beutel;
  return (
    <div className="pl-zaehlzeile">
      <div className="pl-zaehlzeile__text">
        <div className="pl-zaehlzeile__titel">{p.name} {p.tk ? <StatusPill status="info">TK</StatusPill> : null} {fehltWenig(p) ? <StatusPill status="warn">Knapp</StatusPill> : null}</div>
        <div className="pl-small" title={p.herleitung}>{[ort ? p.abteilung : "", positionText(p)].filter(Boolean).join(" · ")}</div>
      </div>
      {leer ? p.erledigt ? null : (
        <StatusPill status="warn">{p.soll === null ? "Nicht im Lager" : `${formatMengeLesbar(p.lager_fehlt, p.einheit)} fehlen`}</StatusPill>
      ) : (
        <div className="pl-zaehler">
          <Button ariaLabel={`${p.name}: weniger`} disabled={!n} onClick={() => setzen((n ?? 0) - 1)}>−</Button>
          <TextField id={`p-${p.position_id}`} label={beutel ? "Beutel" : p.einheit} numeric value={text} invalid={entwurf !== null && n === null} autoComplete="off" onChange={(e) => setEntwurf((e as { target: HTMLInputElement }).target.value)} />
          <Button ariaLabel={`${p.name}: mehr`} disabled={beutel && (n ?? 0) >= p.lager_beutel} onClick={() => setzen((n ?? 0) + 1)}>+</Button>
          <Button
            variant="primary"
            disabled={gesperrt || !ziel || !n}
            ariaLabel={`${p.name}: ${text} ${beutel ? "Beutel" : p.einheit} ${ziel ?? "einpacken"}`}
            onClick={() => {
              onPacken(entwurf === null || n === vorschlag ? null : n);
              setEntwurf(null);
            }}
          >
            {ziel ?? "Einpacken"}
          </Button>
        </div>
      )}
    </div>
  );
}
