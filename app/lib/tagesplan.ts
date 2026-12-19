import type { Database } from "./database.types";
import type { TagesZeile } from "./tagesliste";
import { plusTage } from "./kleinanlass";

/** Person der Stammliste Produktion (Tabelle mitarbeiter), mit oder ohne Zugang zum Planer. */
export type Mitarbeiter = Database["public"]["Tables"]["mitarbeiter"]["Row"];
/** Eingeteilt an einem Tag (View besetzung_tag), mit Arbeitszeit und Herleitung. */
export type BesetzungTag = Database["public"]["Views"]["besetzung_tag"]["Row"];
/** Summe pro Tag und Posten (View besetzung_tag_summe). */
export type BesetzungSumme = Database["public"]["Views"]["besetzung_tag_summe"]["Row"];
/** Stunden pro Person an einem Tag (Funktion tagesplan_personen). */
export type PersonTag = Database["public"]["Functions"]["tagesplan_personen"]["Returns"][number];
/** Zeile der Liste, einer Person zugeteilt (Funktion tagesplan, Feld zuteilung). */
export type Zuteilung = { schluessel: string; mitarbeiter_id: string; name: string };

export const POSTEN = ["Küche", "Patisserie"] as const;

/**
 * Zuteilung des Tages über «zuständig» legen: «Nach Person» gruppiert dann nach der zugeteilten Person, am Bildschirm und im Druck.
 * Ohne Zuteilung bleibt, was die Liste selbst bringt (zuständig aus Welle oder Routine, sonst Rolle).
 */
export function zuteilungAnwenden(zeilen: TagesZeile[], zuteilung: Map<string, Zuteilung>): TagesZeile[] {
  if (!zuteilung.size) return zeilen;
  return zeilen.map((z) => {
    const p = zuteilung.get(z.schluessel);
    return p ? { ...z, zustaendig: p.name } : z;
  });
}

/** Nur die Zeilen einer Person (ihr Zettel); leer = alle Zeilen. */
export function nurPerson(zeilen: TagesZeile[], person: string, zuteilung: Map<string, Zuteilung>): TagesZeile[] {
  if (!person) return zeilen;
  return zeilen.filter((z) => zuteilung.get(z.schluessel)?.name === person);
}

/** Minuten als Stunden mit höchstens einer Stelle: 390 → «6.5 h», 540 → «9 h». */
export function stunden(min: number | null | undefined): string {
  if (min === null || min === undefined) return "–";
  const h = Math.round((Number(min) / 60) * 10) / 10;
  return `${String(h).replace("-", "−")} h`;
}

/** Kurztext pro Person: «4.5 h von 9 h zugeteilt», ohne Besetzung nur die zugeteilte Zeit. */
export function personText(p: Pick<PersonTag, "da" | "arbeit_min" | "zugeteilt_min" | "zeilen" | "ohne_zeit">): string {
  const aufgaben = `${p.zeilen} ${p.zeilen === 1 ? "Aufgabe" : "Aufgaben"}`;
  const ohne = p.ohne_zeit ? `, ${p.ohne_zeit} ohne Zeit` : "";
  if (!p.da) return `${stunden(p.zugeteilt_min)} zugeteilt (${aufgaben}${ohne})`;
  return `${stunden(p.zugeteilt_min)} von ${stunden(p.arbeit_min)} zugeteilt (${aufgaben}${ohne})`;
}

/**
 * Personen zum Zuteilen: zuerst wer an dem Tag eingeteilt ist (Reihenfolge der Stammliste), dann die übrigen Aktiven.
 * Ohne Besetzung für den Tag stehen alle Aktiven unter «da», damit Zuteilen auch ohne Wochenraster geht.
 */
export function zuteilbar(mitarbeiter: Mitarbeiter[], personen: Pick<PersonTag, "mitarbeiter_id" | "da">[]): { da: Mitarbeiter[]; weitere: Mitarbeiter[] } {
  const aktiv = mitarbeiter.filter((m) => m.aktiv).sort(stammFolge);
  const eingeteilt = new Set(personen.filter((p) => p.da).map((p) => p.mitarbeiter_id));
  if (!eingeteilt.size) return { da: aktiv, weitere: [] };
  return { da: aktiv.filter((m) => eingeteilt.has(m.id)), weitere: aktiv.filter((m) => !eingeteilt.has(m.id)) };
}

export function stammFolge(a: Pick<Mitarbeiter, "posten" | "reihenfolge" | "name">, b: Pick<Mitarbeiter, "posten" | "reihenfolge" | "name">): number {
  return POSTEN.indexOf(a.posten as (typeof POSTEN)[number]) - POSTEN.indexOf(b.posten as (typeof POSTEN)[number]) || a.reihenfolge - b.reihenfolge || a.name.localeCompare(b.name, "de-CH");
}

/** Montag der Woche eines Tages (ISO-Datum). */
export function montagVon(iso: string): string {
  const wt = new Date(`${iso}T12:00:00Z`).getUTCDay(); // 0 = Sonntag
  return plusTage(iso, wt === 0 ? -6 : 1 - wt);
}

/** Tage der Woche ab Montag: Mo–Fr, mit Wochenende Mo–So. */
export function wochenTage(montag: string, mitWochenende: boolean): string[] {
  return Array.from({ length: mitWochenende ? 7 : 5 }, (_, i) => plusTage(montag, i));
}

/** «08:00:00» → «08:00». */
export function zeitKurz(t: string | null | undefined): string {
  return (t ?? "").slice(0, 5);
}

/** Eintrag für einen Tag mit den Zeiten der Stammliste. */
export function besetzungNeu(m: Pick<Mitarbeiter, "id" | "beginn" | "ende" | "pause_min">, tag: string) {
  return { tag, mitarbeiter_id: m.id, beginn: zeitKurz(m.beginn), ende: zeitKurz(m.ende), pause_min: m.pause_min };
}

export type ZeitFormular = { beginn: string; ende: string; pause: string };

/** Zeiten prüfen: hh:mm, Ende nach Beginn, Pause 0–240 min. */
export function zeitEingabe(f: ZeitFormular): { beginn: string; ende: string; pause_min: number } | { fehler: string } {
  const zeit = /^([01]\d|2[0-3]):[0-5]\d$/;
  if (!zeit.test(f.beginn) || !zeit.test(f.ende)) return { fehler: "Zeiten als hh:mm eingeben, z. B. 08:00." };
  if (f.ende <= f.beginn) return { fehler: "Ende muss nach dem Beginn liegen." };
  const pause = Number(f.pause.trim() === "" ? "0" : f.pause);
  if (!Number.isInteger(pause) || pause < 0 || pause > 240) return { fehler: "Pause in ganzen Minuten, 0 bis 240." };
  return { beginn: f.beginn, ende: f.ende, pause_min: pause };
}
