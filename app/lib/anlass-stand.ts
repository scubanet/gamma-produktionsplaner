// Stand pro Anlass (Wunsch Dominik 10.12.2026): was ist produziert, was muss noch produziert werden.
// Gezählt und hergeleitet wird in der Datenbank (Views anlass_produktionsstand und anlass_produktionsstand_summe,
// Migration 20261210123040); hier wird nur sortiert, gruppiert und beschriftet.
import { imArchiv } from "./leitstand";
import { suchen } from "./suche";
import type { TeilHerkunft } from "./teilproduktion";

export type Stand = "offen" | "teilweise" | "produziert" | "vor_ort" | "lager" | "zukauf";

export type StandZeile = {
  anlass_id: string | null;
  komponente_id: string | null;
  kategorie: string | null;
  komponente: string | null;
  menge: number | null;
  einheit: string | null;
  art: string | null;
  stand: string | null;
  produziert_am: string | null;
  wellen_text: string | null;
  herleitung: string | null;
  saison_id?: string | null;
  einplanen_welle?: number | null;
  eingeplant_am?: string | null;
  system?: string[] | null;
  lagerung?: string | null;
  haltbarkeit_tage?: number | null;
  haltbarkeit_herleitung?: string | null;
};

export type StandSumme = {
  anlass_id: string | null;
  anlass: string | null;
  datum: string | null;
  datum_bis: string | null;
  status: string | null;
  produktion: string | null;
  zu_produzieren: number | null;
  produziert: number | null;
  teilweise: number | null;
  offen: number | null;
  vor_ort: number | null;
  lager: number | null;
  zukauf: number | null;
  herleitung: string | null;
};

/** Reihenfolge und Beschriftung der Gruppen im aufgeklappten Anlass: zuerst, was noch zu tun ist. */
export const GRUPPEN: { stand: Stand; titel: string; pill: "neutral" | "info" | "ok" | "warn" }[] = [
  { stand: "offen", titel: "Noch zu produzieren", pill: "neutral" },
  { stand: "teilweise", titel: "Teilweise produziert", pill: "info" },
  { stand: "produziert", titel: "Produziert", pill: "ok" },
  { stand: "vor_ort", titel: "Vor Ort", pill: "neutral" },
  { stand: "lager", titel: "Aus dem Lager", pill: "neutral" },
  { stand: "zukauf", titel: "Zukauf", pill: "neutral" },
];

export type Gruppe = { stand: Stand; titel: string; pill: "neutral" | "info" | "ok" | "warn"; zeilen: StandZeile[] };

/** Wonach die Produkte innerhalb eines Anlasses sortiert sind (Wunsch Dominik 30.12.2026). */
export type Sortierung = "kategorie" | "name" | "gericht" | "haltbarkeit" | "lagerung" | "eingeplant";

export const SORTIERUNGEN: { value: Sortierung; label: string }[] = [
  { value: "kategorie", label: "Kategorie" },
  { value: "name", label: "Name A–Z" },
  { value: "gericht", label: "Gericht" },
  { value: "haltbarkeit", label: "Haltbarkeit, kürzeste zuerst" },
  { value: "lagerung", label: "Lagerung" },
  { value: "eingeplant", label: "Eingeplanter Tag" },
];

/** Gemerkte Wahl aus dem Gerät; Unbekanntes ergibt die Vorgabe «Kategorie». */
export const sortierungLesen = (text: string | null): Sortierung => SORTIERUNGEN.find((x) => x.value === text)?.value ?? "kategorie";

const text = (a: string | null | undefined, b: string | null | undefined) => (a && b ? a.localeCompare(b, "de-CH") : a ? -1 : b ? 1 : 0);

/** Sortiert Zeilen; ohne Angabe zum Kriterium stehen sie zuletzt, bei Gleichstand entscheidet der Name. */
export function sortieren(zeilen: StandZeile[], nach: Sortierung, gerichte: Map<string, string[]> = new Map()): StandZeile[] {
  const gericht = (z: StandZeile) => gerichte.get(gerichtSchluessel(z))?.[0];
  // Wie die Anzeige: der eingeplante Tag zählt nur, solange noch etwas zu produzieren ist.
  const tag = (z: StandZeile) => (z.stand === "offen" || z.stand === "teilweise" ? z.eingeplant_am : null);
  const vergleich: Record<Sortierung, (a: StandZeile, b: StandZeile) => number> = {
    kategorie: (a, b) => text(a.kategorie, b.kategorie),
    name: () => 0,
    gericht: (a, b) => text(gericht(a), gericht(b)),
    haltbarkeit: (a, b) => (a.haltbarkeit_tage || Number.MAX_SAFE_INTEGER) - (b.haltbarkeit_tage || Number.MAX_SAFE_INTEGER),
    lagerung: (a, b) => text(a.lagerung, b.lagerung),
    eingeplant: (a, b) => text(tag(a), tag(b)),
  };
  return [...zeilen].sort((a, b) => vergleich[nach](a, b) || text(a.komponente, b.komponente));
}

/** Zeilen eines Anlasses nach Stand gruppiert (Reihenfolge GRUPPEN), innerhalb in der Reihenfolge der Zeilen. Leere Gruppen fallen weg. */
export function gruppieren(zeilen: StandZeile[]): Gruppe[] {
  return GRUPPEN.map((g) => ({ ...g, zeilen: zeilen.filter((z) => z.stand === g.stand) })).filter((g) => g.zeilen.length > 0);
}

/** Produkte suchen: nach Name, Kategorie oder Gericht. */
export const produktSuchen = (zeilen: StandZeile[], suche: string, gerichte: Map<string, string[]>): StandZeile[] =>
  suchen(zeilen, suche, (z) => [z.komponente, z.kategorie, ...(gerichte.get(gerichtSchluessel(z)) ?? [])]);

/** Zeilen nach Anlass. */
export function nachAnlass(zeilen: StandZeile[]): Map<string, StandZeile[]> {
  const m = new Map<string, StandZeile[]>();
  for (const z of zeilen) {
    if (!z.anlass_id) continue;
    m.set(z.anlass_id, [...(m.get(z.anlass_id) ?? []), z]);
  }
  return m;
}

export type GerichtZeile = { anlass_id: string | null; komponente_id: string | null; gerichte: string[] | null };

const gerichtSchluessel = (z: Pick<StandZeile, "anlass_id" | "komponente_id">) => `${z.anlass_id}|${z.komponente_id}`;

/** Gerichte nach Anlass und Komponente (View anlass_komponente_gericht). */
export const gerichteNach = (zeilen: GerichtZeile[]): Map<string, string[]> => new Map(zeilen.map((z) => [gerichtSchluessel(z), z.gerichte ?? []]));

/**
 * Zu welchem Gericht eine Komponente gehört (Wunsch Dominik 22.12.2026): «Für: Rigatoni mit Salsiccia · Fenchelsalat».
 * Alle Gerichte, ungekürzt. Heisst das einzige Gericht gleich wie die Komponente, sagt die Zeile nichts Neues: null.
 */
export function gerichteText(z: Pick<StandZeile, "anlass_id" | "komponente_id" | "komponente">, gerichte: Map<string, string[]>): string | null {
  const g = gerichte.get(gerichtSchluessel(z)) ?? [];
  if (!g.length || (g.length === 1 && g[0].trim().toLowerCase() === (z.komponente ?? "").trim().toLowerCase())) return null;
  return `Für: ${g.join(" · ")}`;
}

/**
 * Anlässe für die Übersicht, nach Datum (ohne Datum zuletzt). «Kommende» blendet durchgeführte und abgerechnete aus
 * (Archiv) und Anlässe ohne etwas zu produzieren (z.B. nur Zukauf), damit die Liste kurz bleibt.
 */
export function anlaesseFuer(summen: StandSumme[], alle: boolean): StandSumme[] {
  return summen
    .filter((s) => s.anlass_id && (alle || (!imArchiv({ status: s.status ?? undefined }) && (s.zu_produzieren ?? 0) > 0)))
    .sort((a, b) => (a.datum ?? "9999").localeCompare(b.datum ?? "9999") || (a.anlass ?? "").localeCompare(b.anlass ?? "", "de-CH"));
}

const zahl = (n: number | null | undefined) => n ?? 0;

/** «33 von 200 produziert»; ohne etwas zu produzieren «Nichts zu produzieren». */
export function standKopf(s: StandSumme): string {
  const total = zahl(s.zu_produzieren);
  return total ? `${zahl(s.produziert)} von ${total} produziert` : "Nichts zu produzieren";
}

/** «4 teilweise · 163 offen»; leere Teile fallen weg. */
export function standDetail(s: StandSumme): string {
  return [s.teilweise ? `${s.teilweise} teilweise` : null, s.offen ? `${s.offen} noch offen` : null].filter(Boolean).join(" · ");
}

/** «Nicht in der Produktion: 18 vor Ort · 1 aus dem Lager · 37 Zukauf»; ohne solche Zeilen leer. */
export function nichtProduziertText(s: StandSumme): string {
  const teile = [s.vor_ort ? `${s.vor_ort} vor Ort` : null, s.lager ? `${s.lager} aus dem Lager` : null, s.zukauf ? `${s.zukauf} Zukauf` : null].filter(Boolean);
  return teile.length ? `Nicht in der Produktion: ${teile.join(" · ")}` : "";
}

/** Fertig, wenn alles zu Produzierende abgehakt ist (und es etwas gab). */
export const fertig = (s: StandSumme): boolean => zahl(s.zu_produzieren) > 0 && zahl(s.produziert) === zahl(s.zu_produzieren);

/** Anteile für den Balken in Prozent: produziert, teilweise, offen; Summe 100 (ohne etwas zu produzieren alles 0). */
export function anteile(s: StandSumme): { produziert: number; teilweise: number; offen: number } {
  const total = zahl(s.zu_produzieren);
  if (!total) return { produziert: 0, teilweise: 0, offen: 0 };
  return { produziert: (zahl(s.produziert) / total) * 100, teilweise: (zahl(s.teilweise) / total) * 100, offen: (zahl(s.offen) / total) * 100 };
}

/** Wohin «Im Küchenpass öffnen» führt: Kleinanlass direkt zum Anlass, Wellen-Anlass zum Küchenpass der Saison. */
export function passHref(s: Pick<StandSumme, "anlass_id" | "produktion">): string {
  return s.produktion === "anlass" ? `/kueche/?ansicht=anlaesse&anlass=${s.anlass_id}` : "/kueche/?ansicht=saison";
}

/**
 * Woher ein Termin kommt (wie im Küchenpass): Kleinanlass direkt, Wellen-Anlass in der ersten offenen Welle.
 * Termine gibt es nur für noch nicht Produziertes, nicht für Zukauf, Lager und vor Ort, und in den Wellen nur mit
 * einer Welle (Komponente mit Systemzuteilung und Haltbarkeit; Datenbank: welle_nr > 0). Sonst null.
 */
export function einplanenHerkunft(
  z: StandZeile,
  anlass: Pick<StandSumme, "anlass_id" | "anlass" | "produktion">,
): TeilHerkunft | null {
  if (z.stand !== "offen" && z.stand !== "teilweise") return null;
  if (anlass.produktion === "anlass") return anlass.anlass_id ? { art: "anlass", anlassId: anlass.anlass_id, anlass: anlass.anlass ?? "" } : null;
  return z.saison_id && z.einplanen_welle ? { art: "welle", saisonId: z.saison_id, welle: z.einplanen_welle } : null;
}

/** «eingeplant am 12.12.2026»; nur für noch nicht Produziertes mit offenem Termin. */
export function eingeplantText(z: StandZeile, datum: (iso: string) => string): string | null {
  return z.eingeplant_am && (z.stand === "offen" || z.stand === "teilweise") ? `eingeplant am ${datum(z.eingeplant_am)}` : null;
}

/**
 * Konservierung und Haltbarkeit aus der Systemzuteilung (Wunsch Dominik 15.12.2026): «SV · 0–2 °C · 21 Tage haltbar».
 * «TK» gibt es als System und als Lagerart, darum ohne Doppel. Haltbarkeit nur für Eigenproduktion (nicht Zukauf, nicht
 * vor Ort); fehlt sie dort, Platzhalter «[Haltbarkeit]». Ohne jede Angabe null.
 */
export function haltbarkeitText(z: StandZeile): string | null {
  const lager = (z.lagerung ?? "").split(", ").filter(Boolean);
  const teile = [...new Set([...(z.system ?? []), ...lager])];
  const eigen = z.stand !== "zukauf" && z.stand !== "vor_ort";
  if (z.haltbarkeit_tage) teile.push(`${z.haltbarkeit_tage} ${z.haltbarkeit_tage === 1 ? "Tag" : "Tage"} haltbar`);
  else if (eigen && teile.length) teile.push("[Haltbarkeit]");
  return teile.length ? teile.join(" · ") : null;
}

/**
 * Summe eines Anlasses ohne die ausgeblendeten Zeilen (Patisserie ausgeblendet, 19.12.2026). Zählt genau wie die View
 * anlass_produktionsstand_summe, nur über die übrigen Zeilen; die Herleitung nennt, was weggelassen ist.
 */
export function summeOhne(s: StandSumme, zeilen: Pick<StandZeile, "stand">[], weg: number): StandSumme {
  if (!weg) return s;
  const n = (st: string) => zeilen.filter((z) => z.stand === st).length;
  const produziert = n("produziert"), teilweise = n("teilweise"), offen = n("offen");
  const vor_ort = n("vor_ort"), lager = n("lager"), zukauf = n("zukauf");
  const zu = produziert + teilweise + offen;
  return {
    ...s,
    zu_produzieren: zu, produziert, teilweise, offen, vor_ort, lager, zukauf,
    herleitung: `${produziert} produziert + ${teilweise} teilweise + ${offen} offen = ${zu} Komponenten zu produzieren; nicht gezählt: ${vor_ort} vor Ort, ${lager} aus dem Lager, ${zukauf} Zukauf; ohne ${weg} Patisserie`,
  };
}
