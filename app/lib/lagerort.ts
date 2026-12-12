// Lagerort pro Produkt (12.12.2026): Die Lagerorte sind die Kühlstellen der Temperaturkontrolle. Ein Produkt hat einen
// Standard-Lagerort (produkt.lagerort_id), gepackte Kisten, Paletten und Rollwagen freiwillig einen Standort
// (kiste.lagerort_id). Ein Ort, der nicht zur Lagerung passt, ist erlaubt: er wird nur weiter unten angeboten.
import type { Database } from "./database.types";

export type Lagerort = Pick<Database["public"]["Tables"]["kuehlstelle"]["Row"], "id" | "name" | "art" | "aktiv" | "reihenfolge">;
export type Art = "kuehlung" | "tk" | "economat";

/** Art der Kühlstelle, die zur Lagerung passt: aus den Häkchen der Systemzuteilung oder dem Text der Lager-Views. */
export function passendeArten(lagerung: { lager_0_2?: boolean | null; lager_tk?: boolean | null; lager_trocken?: boolean | null } | string | null): Art[] {
  if (lagerung === null) return [];
  if (typeof lagerung === "string") {
    const arten: Art[] = [];
    if (lagerung.includes("0–2")) arten.push("kuehlung");
    if (lagerung.includes("TK")) arten.push("tk");
    if (lagerung.includes("Economat")) arten.push("economat");
    return arten;
  }
  return [
    ...(lagerung.lager_0_2 ? (["kuehlung"] as const) : []),
    ...(lagerung.lager_tk ? (["tk"] as const) : []),
    ...(lagerung.lager_trocken ? (["economat"] as const) : []),
  ];
}

/**
 * Auswahl für «Lagerort»: zuerst «kein Lagerort», dann die Orte, die zur Lagerung passen, dann die übrigen aktiven.
 * Inaktive Orte nur, wenn einer gerade zugeteilt ist. Passt keiner, stehen alle in der Reihenfolge der Liste.
 */
export function lagerortOptionen(orte: Lagerort[], arten: Art[], aktuell: string | null): { value: string; label: string }[] {
  const sichtbar = orte.filter((o) => o.aktiv || o.id === aktuell);
  const passt = (o: Lagerort) => arten.includes(o.art as Art);
  const zuerst = arten.length ? sichtbar.filter(passt) : sichtbar;
  const danach = arten.length ? sichtbar.filter((o) => !passt(o)) : [];
  return [
    { value: "", label: "Kein Lagerort" },
    ...zuerst.map((o) => ({ value: o.id, label: o.aktiv ? o.name : `${o.name} (inaktiv)` })),
    ...danach.map((o) => ({ value: o.id, label: `${o.name}${o.aktiv ? "" : " (inaktiv)"} · andere Lagerung` })),
  ];
}

/** Filter der Lagerliste: «» alle, «ohne» ohne Lagerort, sonst die Kühlstelle. */
export function passtLagerort(lagerortId: string | null, filter: string): boolean {
  if (!filter) return true;
  if (filter === "ohne") return !lagerortId;
  return lagerortId === filter;
}
