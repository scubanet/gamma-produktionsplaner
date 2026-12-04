// Tagesliste «Heute» (Entscheid Dominik, 04.12.2026): alle Aufgaben eines Tages aus der Funktion tagesliste().
// Die Datenbank liefert Aufgaben, Status und Herleitung; hier stehen nur Gruppierung, Texte und Zählung.
import type { Database } from "./database.types";

export type TagesZeile = Database["public"]["Functions"]["tagesliste"]["Returns"][number];

export type Gruppierung = "person" | "bereich";

export const BEREICHE: Record<string, string> = {
  kontrolle: "Kontrolle",
  produktion: "Produktion",
  vorbereiten: "Vorbereiten für morgen",
  lager: "Lager",
  etiketten: "Etiketten",
  packen: "Packen und Verladen",
  routine: "Routinen",
};

/** Gruppe ohne Person und ohne Rolle (Kontrolle, Lager, Etiketten, Packen, Routinen ohne Rolle): betrifft das ganze Team. */
export const ALLE = "Alle";

export const istErledigt = (z: Pick<TagesZeile, "status">) => z.status === "erledigt";

/** Abhaken direkt in der Liste geht nur, wo die Datenbank ein Häkchen kennt; der Rest erledigt sich über die verlinkte Seite. */
export const abhakbar = (z: Pick<TagesZeile, "abhaken">) => z.abhaken === "produktion" || z.abhaken === "produktion_anlass" || z.abhaken === "tagesaufgabe" || z.abhaken === "termin";

/** Gruppe einer Zeile: zuständige Person, sonst Rolle (Hauptrolle des Rezepts oder der Routine), sonst «Alle» bzw. der Bereich. */
export function gruppeVon(z: Pick<TagesZeile, "zustaendig" | "rolle" | "bereich">, nach: Gruppierung): string {
  if (nach === "bereich") return BEREICHE[z.bereich] ?? z.bereich;
  if (z.zustaendig) return z.zustaendig;
  if (z.rolle) return `${z.rolle} (Rolle)`;
  return z.bereich === "produktion" ? "[Rolle]" : ALLE;
}

/**
 * Gruppen in fester Reihenfolge: nach Bereich in der Reihenfolge der Datenbank (sortierung);
 * nach Person zuerst «Alle», dann Personen, dann Rollen, dann ohne Rolle, je alphabetisch.
 * In der Gruppe: Überfälliges zuerst, dann nach Sortierung und Titel.
 */
export function gruppieren(zeilen: TagesZeile[], nach: Gruppierung): { titel: string; zeilen: TagesZeile[] }[] {
  const m = new Map<string, TagesZeile[]>();
  for (const z of zeilen) {
    const g = gruppeVon(z, nach);
    m.set(g, [...(m.get(g) ?? []), z]);
  }
  const rang = (titel: string, liste: TagesZeile[]) => {
    if (nach === "bereich") return Math.min(...liste.map((z) => z.sortierung ?? 99));
    if (titel === ALLE) return 0;
    if (titel === "[Rolle]") return 3;
    return titel.endsWith(" (Rolle)") ? 2 : 1;
  };
  const sortiert = [...m.entries()].map(([titel, liste]) => ({ titel, zeilen: liste.sort(zeilenFolge) }));
  return sortiert.sort((a, b) => rang(a.titel, a.zeilen) - rang(b.titel, b.zeilen) || a.titel.localeCompare(b.titel, "de-CH"));
}

function zeilenFolge(a: TagesZeile, b: TagesZeile): number {
  const ue = (z: TagesZeile) => (z.status === "ueberfaellig" ? 0 : 1);
  return ue(a) - ue(b) || (a.sortierung ?? 99) - (b.sortierung ?? 99) || (a.titel ?? "").localeCompare(b.titel ?? "", "de-CH");
}

export function stand(zeilen: Pick<TagesZeile, "status">[]): { erledigt: number; total: number } {
  return { erledigt: zeilen.filter(istErledigt).length, total: zeilen.length };
}

/** Kurztext zum Status für Bildschirm und Druck. */
export function statusText(status: string): string | null {
  switch (status) {
    case "ueberfaellig":
      return "überfällig";
    case "abweichung":
      return "Abweichung";
    default:
      return null;
  }
}

/** Adresse der Liste für einen Tag (QR-Code auf dem Blatt). */
export function tageslisteHref(tag: string, origin = ""): string {
  return `${origin}/heute/?tag=${tag}`;
}

/** Dokumenttitel beim Drucken: «Tagesliste 04.12.2026», damit «Als PDF sichern» einen sprechenden Namen vorschlägt. */
export function druckTitel(tag: string): string {
  const [j, m, t] = tag.split("-");
  return `Tagesliste ${t}.${m}.${j}`;
}

/** Datum aus der Adresse (?tag=JJJJ-MM-TT), sonst heute. */
export function tagLesen(text: string | null, heute: string): string {
  return text && /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(Date.parse(text)) ? text : heute;
}

/**
 * Letzter Tag, den die Liste abdeckt (wie in tagesliste()): produziert wird Montag bis Freitag, darum reicht die Liste
 * am Freitag bis Sonntag (Wunsch Dominik, 04.12.2026). Feiertage sind nicht berücksichtigt.
 */
export function bisTag(tag: string): string {
  const d = new Date(`${tag}T12:00:00Z`);
  if (d.getUTCDay() !== 5) return tag;
  d.setUTCDate(d.getUTCDate() + 2);
  return d.toISOString().slice(0, 10);
}

const WOCHENTAGE = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];

/** «Sa 05.12.» für Aufgaben, die nicht am Tag der Liste fällig sind. */
export function tagKurz(iso: string): string {
  const [, m, t] = iso.split("-");
  return `${WOCHENTAGE[new Date(`${iso}T12:00:00Z`).getUTCDay()]} ${t}.${m}.`;
}

/** Fälligkeit anzeigen, wenn die Aufgabe an einem späteren Tag als dem der Liste fällig ist (Freitag mit Wochenende). */
export function faelligText(z: Pick<TagesZeile, "faellig_am" | "status">, tag: string): string | null {
  return z.faellig_am && z.faellig_am > tag && z.status !== "ueberfaellig" ? tagKurz(z.faellig_am) : null;
}
