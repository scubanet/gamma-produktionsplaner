// Zustand des Etikettendrucks aus der View druck_zustand (Migration 20261203150000).
export type DruckZustandZeile = {
  erreichbar: boolean | null;
  letzte_meldung: string | null;
  meldung: string | null;
  offen: number | null;
  in_arbeit: number | null;
  fehler: number | null;
  rechner: string | null;
};

const zeit = (iso: string) =>
  new Intl.DateTimeFormat("de-CH", { timeZone: "Europe/Zurich", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

/**
 * Warnung für die Küche oder null, wenn alles läuft. Ohne Lebenszeichen seit 5 Minuten (erreichbar = false) wird
 * nichts gedruckt; die Aufträge bleiben offen und kommen, sobald der Druckdienst wieder läuft.
 */
export function druckWarnung(z: DruckZustandZeile | null): { titel: string; text: string } | null {
  if (!z) return null;
  const offen = z.offen ?? 0;
  const fehler = z.fehler ?? 0;
  if (!z.erreichbar) {
    const seit = z.letzte_meldung ? `Letztes Lebenszeichen ${zeit(z.letzte_meldung)}${z.rechner ? ` von ${z.rechner}` : ""}.` : "Der Druckdienst hat sich noch nie gemeldet.";
    const warten = offen > 0 ? ` ${offen} ${offen === 1 ? "Etikett wartet" : "Etiketten warten"} und ${offen === 1 ? "wird" : "werden"} gedruckt, sobald er wieder läuft.` : "";
    return { titel: "Etikettendrucker: Druckdienst läuft nicht", text: `${seit}${warten} Rechner mit dem Druckdienst einschalten und ins Küchennetz bringen.` };
  }
  if (z.meldung) return { titel: "Etikettendrucker meldet ein Problem", text: `${z.meldung}${offen > 0 ? ` · ${offen} offen` : ""}` };
  if (fehler > 0) return { titel: "Etiketten mit Fehler", text: `${fehler} ${fehler === 1 ? "Auftrag ist" : "Aufträge sind"} nicht sicher gedruckt. Am Drucker prüfen und bei Bedarf nochmals drucken.` };
  return null;
}
