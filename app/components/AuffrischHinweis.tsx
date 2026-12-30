"use client";

import { useAlterStand } from "@/lib/zwischenspeicher";

const uhr = new Intl.DateTimeFormat("de-CH", { timeZone: "Europe/Zurich", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/** Sagt, dass die Seite noch den gemerkten Stand zeigt: während des Auffrischens und wenn es scheitert (kein Netz). */
export function AuffrischHinweis() {
  const alt = useAlterStand();
  if (!alt) return null;
  const zeit = uhr.format(alt.zeit).replace(",", "");
  return (
    <p className="pl-auffrischen" role="status">
      {alt.fehler ? `Stand vom ${zeit}, nicht aufgefrischt` : `Stand vom ${zeit}, wird aufgefrischt …`}
    </p>
  );
}
