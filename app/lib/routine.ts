// Routinen für die Tagesliste «Heute» (Angabe Dominik, 04.12.2026): Vorlagen pro Wochentag, z. B. Küchenreinigung nach der Schicht.
// Die Datenbank setzt sie in tagesliste() ein; hier stehen nur Formular, Prüfung und Texte.
import type { Database } from "./database.types";

export type Routine = Database["public"]["Tables"]["routine"]["Row"];
export type RoutineDaten = Pick<Routine, "name" | "wochentage" | "zeitpunkt" | "zustaendig" | "rolle" | "dauer_min" | "haccp" | "aktiv" | "reihenfolge" | "bemerkung" | "anlaesse_naechste_woche">;

/** ISO-Wochentage: 1 = Montag … 7 = Sonntag. */
export const WOCHENTAGE = [
  { nr: 1, kurz: "Mo" }, { nr: 2, kurz: "Di" }, { nr: 3, kurz: "Mi" }, { nr: 4, kurz: "Do" },
  { nr: 5, kurz: "Fr" }, { nr: 6, kurz: "Sa" }, { nr: 7, kurz: "So" },
] as const;

export type RoutineFormular = {
  name: string; wochentage: number[]; zeitpunkt: string; zustaendig: string; rolle: string;
  dauer: string; haccp: boolean; aktiv: boolean; reihenfolge: string; bemerkung: string; anlaesse: boolean;
};

export const routineStandard = (): RoutineFormular => ({
  name: "", wochentage: [1, 2, 3, 4, 5], zeitpunkt: "", zustaendig: "", rolle: "", dauer: "", haccp: false, aktiv: true, reihenfolge: "100", bemerkung: "", anlaesse: false,
});

export const routineFormular = (r: Routine): RoutineFormular => ({
  name: r.name, wochentage: [...r.wochentage], zeitpunkt: r.zeitpunkt ?? "", zustaendig: r.zustaendig ?? "", rolle: r.rolle ?? "",
  dauer: r.dauer_min === null ? "" : String(r.dauer_min), haccp: r.haccp, aktiv: r.aktiv, reihenfolge: String(r.reihenfolge), bemerkung: r.bemerkung ?? "",
  anlaesse: r.anlaesse_naechste_woche,
});

/** Wochentage als kurzer Text: «Mo–Fr», «Fr», «Mo, Mi, Fr», «täglich». */
export function tageText(tage: number[]): string {
  const t = [...new Set(tage)].filter((n) => n >= 1 && n <= 7).sort((a, b) => a - b);
  if (t.length === 7) return "täglich";
  const kurz = (n: number) => WOCHENTAGE[n - 1].kurz;
  const zusammenhaengend = t.length > 2 && t.every((n, i) => i === 0 || n === t[i - 1] + 1);
  return zusammenhaengend ? `${kurz(t[0])}–${kurz(t[t.length - 1])}` : t.map(kurz).join(", ");
}

export function tagUmschalten(tage: number[], nr: number): number[] {
  return (tage.includes(nr) ? tage.filter((n) => n !== nr) : [...tage, nr]).sort((a, b) => a - b);
}

const text = (s: string, max: number) => {
  const t = s.trim();
  return t.length > max ? undefined : t || null;
};

export function routineEingabe(f: RoutineFormular): RoutineDaten | { fehler: string } {
  const name = f.name.trim();
  if (!name || name.length > 120) return { fehler: "Name: 1 bis 120 Zeichen, z.B. «Küchenreinigung»." };
  const wochentage = [...new Set(f.wochentage)].filter((n) => Number.isInteger(n) && n >= 1 && n <= 7).sort((a, b) => a - b);
  if (!wochentage.length) return { fehler: "Mindestens einen Wochentag wählen." };
  const zeitpunkt = text(f.zeitpunkt, 80);
  const zustaendig = text(f.zustaendig, 80);
  const rolle = text(f.rolle, 80);
  const bemerkung = text(f.bemerkung, 300);
  if (zeitpunkt === undefined || zustaendig === undefined || rolle === undefined) return { fehler: "Zeitpunkt, Person und Rolle: höchstens 80 Zeichen." };
  if (bemerkung === undefined) return { fehler: "Bemerkung: höchstens 300 Zeichen." };
  let dauer_min: number | null = null;
  if (f.dauer.trim()) {
    dauer_min = Number(f.dauer.trim());
    if (!Number.isInteger(dauer_min) || dauer_min < 1 || dauer_min > 600) return { fehler: "Dauer: ganze Minuten von 1 bis 600, oder leer." };
  }
  const reihenfolge = Number(f.reihenfolge.trim() || "100");
  if (!Number.isInteger(reihenfolge)) return { fehler: "Reihenfolge: eine ganze Zahl." };
  return { name, wochentage, zeitpunkt, zustaendig, rolle, dauer_min, haccp: f.haccp, aktiv: f.aktiv, reihenfolge, bemerkung, anlaesse_naechste_woche: f.anlaesse };
}
