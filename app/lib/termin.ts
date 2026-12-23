// Eingeplante Produktion (Tabelle produktion_termin, Wunsch Dominik 04.12.2026): eine Zeile des Küchenpasses an einem
// bestimmten Tag, optional mit Menge. Erscheint in «Heute»; abhaken erfasst die Menge als Teilmenge.
// Seit dem 23.12.2026 geht Einplanen ans Lager (lib/einplanen.ts); Termine gibt es nur noch für Zeilen ohne rechenbare Menge.
import type { Database } from "./database.types";
import { formatDatum, formatMengeLesbar } from "./format";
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

/**
 * Warnung vor dem doppelten Einplanen: welche offenen Termine diese Zeile schon hat (Durchsicht 22.12.2026,
 * Stangensellerie zweimal am gleichen Tag). null = nichts offen, ohne Rückfrage speichern. Sperrt nicht: Teilmengen
 * auf mehreren Tagen sind normal.
 */
export function doppeltHinweis(termine: Pick<Termin, "tag" | "menge" | "einheit" | "erledigt_am">[], alles: string): string | null {
  const offen = termine.filter((t) => !t.erledigt_am);
  if (!offen.length) return null;
  return `${offen.map((t) => `${formatDatum(t.tag)}: ${t.menge === null ? alles : formatMengeLesbar(t.menge, t.einheit ?? "")}`).join(", ")}. Zusätzlich einplanen?`;
}

/**
 * Derselbe Termin ist schon offen eingeplant (gleicher Tag, gleiche Menge)? Verhindert Doppeleinträge durch zweimal
 * «Einplanen» (Ciderdressing am 04.12.2026 zweimal im Abstand von 2 Sekunden erfasst).
 */
export function schonEingeplant(termine: Pick<Termin, "tag" | "menge" | "erledigt_am">[], zeile: { tag: string; menge?: number | null }): boolean {
  return termine.some((t) => !t.erledigt_am && t.tag === zeile.tag && (t.menge === null ? null : Number(t.menge)) === (zeile.menge ?? null));
}
