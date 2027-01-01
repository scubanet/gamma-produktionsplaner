import type { Database } from "./database.types";

// Tägliche Kontrolle (Wunsch Dominik 19.12.2026): «dass wir nicht irgendwo etwas vergessen, verpassen oder zu wenig
// produziert haben». Die Prüfhinweise rechnet die Datenbank (Funktion kontrolle, View kontrolle_heute,
// Migration 20261219092113) aus der Vorausplanung und den Prüfhinweisen der Anlässe; hier wird nur sortiert,
// gezählt und verlinkt. Hinweise sperren nichts.

export type KontrollTag = Database["public"]["Views"]["kontrolle_tage_heute"]["Row"];

export type KontrollHinweis = {
  farbe: string | null;
  code: string | null;
  text: string | null;
  anlass_id: string | null;
  anlass: string | null;
  datum: string | null;
  spaetestens: string | null;
  anzahl: number | null;
  bezuege: string[] | null;
  herleitung: string | null;
  rang: number | null;
};

/** Hinweise aus der Vorausplanung (Mengen und Zeitfenster); die übrigen betreffen die Vollständigkeit des Anlasses. */
const PRODUKTION = new Set([
  "kontrolle_spaetestens_vorbei", "kontrolle_spaetestens_heute", "kontrolle_fenster_knapp", "kontrolle_zu_spaet_eingeplant",
  "kontrolle_anlasstag", "kontrolle_ohne_werktag", "kontrolle_ohne_haltbarkeit", "kontrolle_ohne_beutel",
]);

/** Vorbei, aber Kisten nicht abgeschlossen: Erinnerung auf «Heute» ab dem Tag danach (22.12.2026). */
export const istAbschluss = (h: Pick<KontrollHinweis, "code">) => h.code === "kontrolle_abschluss_offen";

export const istProduktion = (h: Pick<KontrollHinweis, "code">) => PRODUKTION.has(h.code ?? "");

/** Rot zuerst, dann nach Regel, Datum und Anlass. */
export function sortieren(liste: KontrollHinweis[]): KontrollHinweis[] {
  return [...liste].sort(
    (a, b) =>
      (a.rang ?? 999) - (b.rang ?? 999) ||
      (a.datum ?? "9999").localeCompare(b.datum ?? "9999") ||
      (a.anlass ?? "").localeCompare(b.anlass ?? "", "de-CH"),
  );
}

export function zaehlen(liste: KontrollHinweis[]): { rot: number; gelb: number } {
  return { rot: liste.filter((h) => h.farbe === "rot").length, gelb: liste.filter((h) => h.farbe === "gelb").length };
}

/** «2 rote und 5 gelbe Hinweise», «Keine Hinweise». */
export function zaehlText({ rot, gelb }: { rot: number; gelb: number }): string {
  if (!rot && !gelb) return "Keine Hinweise";
  const teile = [rot ? `${rot} ${rot === 1 ? "roter" : "rote"}` : null, gelb ? `${gelb} ${gelb === 1 ? "gelber" : "gelbe"}` : null].filter(Boolean);
  return `${teile.join(" und ")} ${rot + gelb === 1 ? "Hinweis" : "Hinweise"}`;
}

/** Wo der Hinweis behoben wird. */
export function ziel(h: Pick<KontrollHinweis, "code" | "anlass_id">): { href: string; label: string } | null {
  if (!h.anlass_id) return null;
  if (istProduktion(h)) return { href: `/produktion/vorausplanung/?anlass=${h.anlass_id}`, label: "In der Vorausplanung ansehen" };
  if (istAbschluss(h)) return { href: `/packliste/?anlass=${h.anlass_id}`, label: "Auf der Packliste abschliessen" };
  if (h.code === "zuteilung_offen" || h.code === "kontrolle_ohne_produkt") return { href: `/systemzuteilung/?anlass=${h.anlass_id}`, label: "Systemzuteilung öffnen" };
  if (h.code === "gericht_ohne_komponenten") return { href: `/anlaesse/fuellen/?id=${h.anlass_id}`, label: "Gerichte ergänzen" };
  return { href: `/anlaesse/bearbeiten/?id=${h.anlass_id}`, label: "Anlass öffnen" };
}

/** Rot → critical, gelb → warn (wie in Systemzuteilung und Wellen). */
export const pill = (farbe: string | null): "critical" | "warn" => (farbe === "rot" ? "critical" : "warn");

/** Bezüge kürzen: höchstens max nennen, den Rest zählen. */
export function bezugText(bezuege: string[] | null, max = 3): string {
  const b = bezuege ?? [];
  if (!b.length) return "";
  const rest = b.length - max;
  return b.slice(0, max).join("; ") + (rest > 0 ? ` und ${rest} weitere` : "");
}
