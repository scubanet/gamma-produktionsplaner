// Leitstand: kleine Hilfen für die Anzeige. Gezählt wird in der Datenbank (Views leitstand_wellen, leitstand_rezepte).

export type LeitAnlass = { id: string; name: string; datum: string | null; datum_bis: string | null; saison_id: string | null; status?: string };

/** Durchgeführt oder abgerechnet: gehört ins Archiv der Anlassliste und läuft nicht mehr (PR #21, Automatik anlaesse_abschliessen). */
export const imArchiv = (a: { status?: string }): boolean => a.status === "durchgefuehrt" || a.status === "abgerechnet";

const isoHeute = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Ganze Tage von heute bis zum Datum (ISO JJJJ-MM-TT); negativ, wenn es vorbei ist. */
export function tageBis(datum: string, heute: Date = new Date()): number {
  const [j, m, t] = datum.split("-").map(Number);
  return Math.round((Date.UTC(j, m - 1, t) - Date.UTC(heute.getFullYear(), heute.getMonth(), heute.getDate())) / 86_400_000);
}

/** Der Anlass, der läuft oder als nächster beginnt; ohne kommenden Anlass keiner. Archivierte zählen nicht. */
export function naechsterAnlass<T extends LeitAnlass>(anlaesse: T[], heute: Date = new Date()): T | null {
  const h = isoHeute(heute);
  return (
    [...anlaesse]
      .filter((a) => a.datum !== null && (a.datum_bis ?? a.datum)! >= h && !imArchiv(a))
      .sort((a, b) => a.datum!.localeCompare(b.datum!))[0] ?? null
  );
}

/**
 * Kleinanlässe (Produktion pro Anlass), die laufen oder kommen, nach Datum; ohne Datum zuletzt.
 * Durchgeführte und abgerechnete fallen weg (Archiv); die übrigen 2 Tage nach dem Anlass.
 */
export function kleinanlaesseKommend<T extends LeitAnlass & { produktion: string }>(anlaesse: T[], heute: Date = new Date()): T[] {
  const grenze = new Date(heute);
  grenze.setDate(grenze.getDate() - 2);
  const g = isoHeute(grenze);
  return anlaesse
    .filter((a) => a.produktion === "anlass" && !imArchiv(a) && (a.datum === null || (a.datum_bis ?? a.datum) >= g))
    .sort((a, b) => (a.datum ?? "9999").localeCompare(b.datum ?? "9999"));
}

/** «in 41 Tagen», «morgen», «heute», «läuft» (bis und mit letztem Tag), danach «vorbei»; archiviert «durchgeführt». */
export function wannText(a: LeitAnlass, heute: Date = new Date()): string {
  if (!a.datum) return "[Datum]";
  const tage = tageBis(a.datum, heute);
  if (tage > 1) return `in ${tage} Tagen`;
  if (tage === 1) return "morgen";
  if (tage === 0) return "heute";
  if (imArchiv(a)) return "durchgeführt";
  return tageBis(a.datum_bis ?? a.datum, heute) >= 0 ? "läuft" : "vorbei";
}

/** welle_nr 0 sind Komponenten ohne Welle (Zukauf, offen, nur vor Ort). */
export const wellenName = (nr: number): string => (nr === 0 ? "Ohne Welle" : `Welle ${nr}`);

export function summe(z: { aufgaben: number | null; erledigt: number | null }[]): { aufgaben: number; erledigt: number } {
  return z.reduce<{ aufgaben: number; erledigt: number }>((s, x) => ({ aufgaben: s.aufgaben + (x.aufgaben ?? 0), erledigt: s.erledigt + (x.erledigt ?? 0) }), { aufgaben: 0, erledigt: 0 });
}

/** «12 / 180» freigegebene Rezepte der Saison; ohne Saison oder ohne verknüpfte Rezepte «0 / 0». */
export function rezepteStand(zeilen: { saison_id: string | null; rezepte: number | null; freigegeben: number | null }[], saisonId: string | null): { rezepte: number; freigegeben: number } {
  const z = saisonId === null ? undefined : zeilen.find((x) => x.saison_id === saisonId);
  return { rezepte: z?.rezepte ?? 0, freigegeben: z?.freigegeben ?? 0 };
}

/** Anlässe, die in den nächsten 7 Tagen laufen oder beginnen (heute bis heute + 6), nach Datum; ohne Archiv. */
export function dieseWoche<T extends LeitAnlass>(anlaesse: T[], heute: Date = new Date()): T[] {
  const h = isoHeute(heute);
  const ende = new Date(heute);
  ende.setDate(ende.getDate() + 6);
  const e = isoHeute(ende);
  return anlaesse
    .filter((a) => a.datum !== null && a.datum <= e && (a.datum_bis ?? a.datum) >= h && !imArchiv(a))
    .sort((a, b) => a.datum!.localeCompare(b.datum!));
}
