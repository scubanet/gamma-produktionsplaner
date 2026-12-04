// Eingeplante Produktion (Tabelle produktion_termin, Wunsch Dominik 04.12.2026): eine Zeile des Küchenpasses an einem
// bestimmten Tag, optional mit Menge. Erscheint in «Heute»; abhaken erfasst die Menge als Teilmenge.
import type { Database } from "./database.types";
import { teilMenge, type TeilHerkunft } from "./teilproduktion";

export type Termin = Database["public"]["Tables"]["produktion_termin"]["Row"];

/** Nächster Produktionstag nach heute: Montag bis Freitag (am Wochenende wird nicht produziert). */
export function naechsterArbeitstag(heute: string): string {
  const d = new Date(`${heute}T12:00:00Z`);
  do d.setUTCDate(d.getUTCDate() + 1);
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6);
  return d.toISOString().slice(0, 10);
}

/** Prüft die Eingabe und baut die Zeile für produktion_termin. Menge leer = ganze Menge (abhaken hakt die Zeile ab). */
export function terminZeile(
  h: TeilHerkunft,
  komponenteId: string,
  einheit: string | null,
  eingabe: { tag: string; menge: string; bemerkung: string },
  heute: string,
): Database["public"]["Tables"]["produktion_termin"]["Insert"] | { fehler: string } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(eingabe.tag)) return { fehler: "Tag fehlt." };
  if (eingabe.tag < heute) return { fehler: "Der Tag liegt in der Vergangenheit." };
  let menge: number | null = null;
  if (eingabe.menge.trim()) {
    if (!einheit) return { fehler: "Ohne Einheit lässt sich keine Menge einplanen; Feld leer lassen." };
    const m = teilMenge(eingabe.menge);
    if (typeof m !== "number") return m;
    menge = m;
  }
  const bemerkung = eingabe.bemerkung.trim() || null;
  if (bemerkung && bemerkung.length > 200) return { fehler: "Bemerkung: höchstens 200 Zeichen." };
  return {
    komponente_id: komponenteId,
    ...(h.art === "welle" ? { saison_id: h.saisonId, welle_nr: h.welle } : { anlass_id: h.anlassId }),
    tag: eingabe.tag,
    menge,
    einheit: menge === null ? null : einheit,
    bemerkung,
  };
}
