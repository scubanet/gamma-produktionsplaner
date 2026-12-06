// Persönliche Aufgaben («Meine Aufgaben» auf «Heute»; Wunsch Dominik 05.12.2026, für alle Benutzer).
// Tabelle persoenliche_aufgabe: jeder Zugang sieht nur seine eigenen Zeilen. Hier nur Einteilung, Texte und Prüfung.
import type { Database } from "./database.types";
import { heuteZuerich } from "./kleinanlass";
import { tagKurz } from "./tagesliste";

export type Aufgabe = Database["public"]["Tables"]["persoenliche_aufgabe"]["Row"];
export type Person = Database["public"]["Functions"]["aufgabe_personen"]["Returns"][number];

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

/**
 * Eigene Aufgaben (stehen bei mir, auch von anderen zugewiesene) und an andere vergebene (von mir notiert, stehen bei
 * jemand anderem). Ohne bekannte eigene id gilt alles als eigen.
 */
export function aufteilen(liste: Aufgabe[], ich: string | null): { eigene: Aufgabe[]; vergeben: Aufgabe[] } {
  if (!ich) return { eigene: liste, vergeben: [] };
  return {
    eigene: liste.filter((a) => a.user_id === ich),
    vergeben: liste.filter((a) => a.user_id !== ich && a.erstellt_von === ich),
  };
}

/** Name einer Person aus der Liste; unbekannt (z. B. gesperrt) als Platzhalter. */
export const personName = (personen: Person[], id: string | null) => personen.find((p) => p.id === id)?.name ?? "[Person]";

/** Herkunft bzw. Ziel: «für David» (Person ohne Zugang), «von Dominik» bei zugewiesenen, «an Yannick» bei vergebenen, sonst leer. */
export function zuweisungText(a: Pick<Aufgabe, "user_id" | "erstellt_von" | "fuer_name">, ich: string | null, personen: Person[]): string {
  if (a.fuer_name) return `für ${a.fuer_name}`;
  if (!ich || !a.erstellt_von || a.user_id === a.erstellt_von) return "";
  if (a.user_id === ich) return `von ${personName(personen, a.erstellt_von)}`;
  return `an ${personName(personen, a.user_id)}`;
}

/** Name einer Person ohne Zugang: ohne Leerzeichen am Rand, leer = keiner; höchstens 80 Zeichen. */
export function fuerNamePruefen(roh: string): { fuer_name: string | null } | { fehler: string } {
  const n = roh.trim();
  if (n.length > 80) return { fehler: "Name: höchstens 80 Zeichen." };
  return { fuer_name: n || null };
}
