// Gleiche Gerichte über alle Menülinien nur einmal erfassen (Auftrag Dominik 01.01.2027, WEF). Zusammenfassen und
// Umrechnen macht die Datenbank (gericht_sammelliste, gerichte_fuellen); hier nur Texte und die Prüfung der Eingabe.
import type { Database, Json } from "./database.types";
import { dezimal } from "./anlass";
import { formatZahl } from "./format";

export type Sammel = Database["public"]["Views"]["gericht_sammelliste"]["Row"];
export type Zeile = { komponenteId: string | null; name: string; kategorie: string; menge: string; einheit: string };

/** Worauf sich die Menge bezieht, für die Beschriftung des Feldes. */
export const bezug = (art: string | null) => (art === "Stk" ? "pro Stück" : art === "kg" ? "pro kg" : "pro Gast");

export function totalText(s: Pick<Sammel, "menge_total" | "art" | "ohne_gaeste">): string {
  if (!s.menge_total) return "[Gäste]";
  const t = s.art === "kg" ? `${formatZahl(s.menge_total, 1)} kg` : `${formatZahl(s.menge_total)} ${s.art === "Stk" ? "Stk" : "Portionen"}`;
  return s.ohne_gaeste ? `${t} + [Gäste]` : t;
}

/** Prüft die Zeilen und baut die Liste für gerichte_fuellen. Leere Menge ist erlaubt ([Menge]). */
export function fuellDaten(zeilen: Zeile[]): { daten: Json } | { fehler: string } {
  if (!zeilen.length) return { fehler: "Mindestens eine Komponente wählen." };
  const daten: { [k: string]: Json }[] = [];
  for (const z of zeilen) {
    const menge = dezimal(z.menge, 100000);
    if (menge === undefined) return { fehler: `${z.name}: Zahl ab 0 mit höchstens 2 Stellen, oder leer für [Menge].` };
    if (!z.komponenteId && !z.kategorie) return { fehler: `${z.name}: Kategorie wählen.` };
    daten.push({ ...(z.komponenteId ? { komponente_id: z.komponenteId } : { name: z.name, kategorie: z.kategorie }), menge, einheit: z.einheit });
  }
  return { daten };
}
