"use client";

import { Children, useId, useState, type ReactNode } from "react";

/**
 * Aktionen einer Küchenpass-Zeile (Zuteilen, Verschieben, Einplanen, Rezept …). Am grossen Bildschirm stehen alle
 * nebeneinander; am Handy und iPad nur «Mehr», aufgeklappt auf einer eigenen Zeile, damit sie Name und Menge nie
 * verdecken (Durchsicht 22.12.2026). Eine einzelne Aktion steht immer direkt da.
 */
export function PassAktionen({ titel, children }: { titel: string; children: ReactNode }) {
  const [offen, setOffen] = useState(false);
  const id = useId();
  const aktionen = Children.toArray(children);
  if (aktionen.length < 2) return <>{aktionen}</>;
  return (
    <>
      <button type="button" className="pl-pass__rezept pl-pass__mehr pl-print-hide" aria-expanded={offen} aria-controls={id} aria-label={`${titel}: ${offen ? "weniger" : "mehr"} Aktionen`} onClick={() => setOffen((o) => !o)}>
        {offen ? "Weniger" : "Mehr"}
      </button>
      <div id={id} className={offen ? "pl-pass__aktionen pl-pass__aktionen--offen" : "pl-pass__aktionen"}>
        {aktionen}
      </div>
    </>
  );
}
