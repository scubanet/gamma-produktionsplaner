// Persönliche Aufgaben («Meine Aufgaben» auf «Heute»; Wunsch Dominik 05.12.2026, für alle Benutzer).
// Tabelle persoenliche_aufgabe: jeder Zugang sieht nur seine eigenen Zeilen. Hier nur Einteilung, Texte und Prüfung.
import type { Database } from "./database.types";
import { heuteZuerich } from "./kleinanlass";
import { tagKurz } from "./tagesliste";

export type Aufgabe = Database["public"]["Tables"]["persoenliche_aufgabe"]["Row"];

export const TEXT_MAX = 300;

/** Text und Fälligkeit prüfen; leeres Datum = ohne Fälligkeit. */
export function aufgabePruefen(text: string, faellig: string): { text: string; faellig_am: string | null } | { fehler: string } {
  const t = text.trim();
  if (!t) return { fehler: "Bitte zuerst eintragen, was zu tun ist." };
  if (t.length > TEXT_MAX) return { fehler: `Höchstens ${TEXT_MAX} Zeichen.` };
  const d = faellig.trim();
  if (d && !/^\d{4}-\d{2}-\d{2}$/.test(d)) return { fehler: "Datum prüfen." };
  return { text: t, faellig_am: d || null };
}

/** Fällig an diesem Tag: ohne Datum oder Datum bis und mit Tag. Überfällige bleiben einfach stehen. */
export const istFaellig = (a: Pick<Aufgabe, "faellig_am">, tag: string) => !a.faellig_am || a.faellig_am <= tag;

/**
 * Einteilung für die Liste eines Tages:
 * fällig (mit Datum zuerst, nach Datum; dann ohne Datum, älteste zuerst), später (nach Datum),
 * erledigt (nur heute abgehakte, damit man sich verklickt zurücknehmen kann; zuletzt abgehakte zuerst).
 */
export function einteilen(liste: Aufgabe[], tag: string, heute: string) {
  const offen = liste.filter((a) => !a.erledigt_am);
  const nachErstellt = (a: Aufgabe, b: Aufgabe) => a.erstellt_am.localeCompare(b.erstellt_am);
  const faellig = offen
    .filter((a) => istFaellig(a, tag))
    .sort((a, b) => (a.faellig_am ? 0 : 1) - (b.faellig_am ? 0 : 1) || (a.faellig_am ?? "").localeCompare(b.faellig_am ?? "") || nachErstellt(a, b));
  const spaeter = offen.filter((a) => !istFaellig(a, tag)).sort((a, b) => (a.faellig_am ?? "").localeCompare(b.faellig_am ?? "") || nachErstellt(a, b));
  const erledigt = liste
    .filter((a) => a.erledigt_am && heuteZuerich(new Date(a.erledigt_am)) === heute)
    .sort((a, b) => (b.erledigt_am ?? "").localeCompare(a.erledigt_am ?? ""));
  return { faellig, spaeter, erledigt };
}

/** Kurzer Hinweis zur Fälligkeit, ohne Warnton: «heute», «seit Mo 07.12.», «bis Mo 07.12.». */
export function faelligHinweis(a: Pick<Aufgabe, "faellig_am">, tag: string): string {
  if (!a.faellig_am) return "";
  if (a.faellig_am === tag) return "heute";
  return a.faellig_am < tag ? `seit ${tagKurz(a.faellig_am)}` : `bis ${tagKurz(a.faellig_am)}`;
}
