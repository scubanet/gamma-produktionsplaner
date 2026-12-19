// Vorausplanung (Wunsch Dominik 19.12.2026): pro Produkt über alle kommenden Anlässe, was noch zu produzieren ist und
// was schon heute produziert werden kann. Bedarf, Lager, Fehlmenge und Zeitfenster rechnet die Datenbank
// (Funktionen vorausplanung / vorausplanung_produkt, Views vorausplanung_bedarf / vorausplanung_uebersicht,
// Migration 20261219084930); hier wird nur gefiltert, sortiert und beschriftet.
import { formatDatum } from "./format";

export type VorausZustand = "jetzt" | "spaeter" | "gedeckt" | "abgehakt" | "ohne_menge" | "ohne_haltbarkeit";

export type VorausProdukt = {
  produkt_id: string | null;
  produkt_nr: number | null;
  produkt: string | null;
  kategorie: string | null;
  einheit: string | null;
  gruppe: string | null;
  haltbarkeit_tage: number | null;
  menge_im_lager: number | null;
  menge_bedarf: number | null;
  menge_aus_lager: number | null;
  menge_fehlt: number | null;
  menge_jetzt: number | null;
  jetzt_bis: string | null;
  jetzt_spaetestens: string | null;
  menge_spaeter: number | null;
  spaeter_ab: string | null;
  spaeter_spaetestens: string | null;
  naechster_bedarf: string | null;
  letzter_bedarf: string | null;
  bedarfe: number | null;
  anlaesse: string | null;
  ohne_menge: boolean | null;
  ohne_werktag: boolean | null;
  eingeplant_am: string | null;
  zustand: string | null;
  herleitung: string | null;
};

export type VorausBedarf = {
  produkt_id: string | null;
  anlass_id: string | null;
  anlass: string | null;
  produktion: string | null;
  service_id: string | null;
  service: string | null;
  datum: string | null;
  einheit: string | null;
  gruppe: string | null;
  menge_bedarf: number | null;
  menge_gepackt: number | null;
  menge_aus_lager: number | null;
  menge_fehlt: number | null;
  frisch: boolean | null;
  abgehakt: boolean | null;
  haltbarkeit_tage: number | null;
  fruehestens: string | null;
  spaetestens: string | null;
  zustand: string | null;
  ohne_werktag: boolean | null;
  herleitung: string | null;
};

export type Auswahl = "jetzt" | "spaeter" | "gedeckt" | "alle";

/** Schlüssel eines Produkts: Produkt und Einheitengruppe (kg|l oder Stk). */
export const produktSchluessel = (p: { produkt_id: string | null; gruppe: string | null }) => `${p.produkt_id}|${p.gruppe}`;

/** Bedarfe nach Produkt, innerhalb nach Datum. */
export function nachProdukt(bedarfe: VorausBedarf[]): Map<string, VorausBedarf[]> {
  const m = new Map<string, VorausBedarf[]>();
  for (const b of bedarfe) {
    const k = produktSchluessel(b);
    m.set(k, [...(m.get(k) ?? []), b]);
  }
  for (const liste of m.values()) liste.sort((a, b) => (a.datum ?? "9999").localeCompare(b.datum ?? "9999") || (a.service ?? "").localeCompare(b.service ?? "", "de-CH"));
  return m;
}

/** In welche Auswahl ein Produkt gehört: «Jetzt produzierbar», «Später» oder «Gedeckt» (dazu ohne Menge, ohne Haltbarkeit). */
export function auswahlVon(p: VorausProdukt): Exclude<Auswahl, "alle"> {
  if (p.zustand === "jetzt") return "jetzt";
  if (p.zustand === "spaeter" || p.zustand === "ohne_haltbarkeit") return "spaeter";
  return "gedeckt";
}

/** Sortierung: was zuerst gebraucht wird, zuerst (jetzt: spätester Produktionstag; später: frühester Tag), dann Name. */
function sortTag(p: VorausProdukt): string {
  if (p.zustand === "jetzt") return p.jetzt_spaetestens ?? "9999";
  if (p.zustand === "spaeter") return p.spaeter_ab ?? "9999";
  return p.naechster_bedarf ?? "9999";
}

/**
 * Produkte für die Liste: nach Auswahl und optional nach Anlass gefiltert (ein Produkt bleibt, wenn einer seiner
 * Bedarfe zum Anlass gehört), sortiert nach dem Tag, der zählt. Ganz Abgehaktes erscheint nur unter «Alle».
 */
export function produkteFuer(produkte: VorausProdukt[], auswahl: Auswahl, anlassId: string, bedarfe: Map<string, VorausBedarf[]>): VorausProdukt[] {
  return produkte
    .filter((p) => (auswahl === "alle" ? true : p.zustand !== "abgehakt" && auswahlVon(p) === auswahl))
    .filter((p) => !anlassId || (bedarfe.get(produktSchluessel(p)) ?? []).some((b) => b.anlass_id === anlassId))
    .sort((a, b) => sortTag(a).localeCompare(sortTag(b)) || (a.produkt ?? "").localeCompare(b.produkt ?? "", "de-CH"));
}

/** Anzahl Produkte pro Auswahl (für die Beschriftung der Knöpfe). */
export function zaehlen(produkte: VorausProdukt[]): Record<Auswahl, number> {
  const z: Record<Auswahl, number> = { jetzt: 0, spaeter: 0, gedeckt: 0, alle: produkte.length };
  for (const p of produkte) if (p.zustand !== "abgehakt") z[auswahlVon(p)]++;
  return z;
}

/** Anlässe für die Auswahl «Anlass», nach erstem Datum. */
export function anlassOptionen(bedarfe: VorausBedarf[]): { value: string; label: string }[] {
  const m = new Map<string, { name: string; datum: string }>();
  for (const b of bedarfe) {
    if (!b.anlass_id) continue;
    const alt = m.get(b.anlass_id);
    const datum = b.datum ?? "9999";
    if (!alt || datum < alt.datum) m.set(b.anlass_id, { name: b.anlass ?? "[Anlass]", datum });
  }
  return [...m.entries()]
    .sort((a, b) => a[1].datum.localeCompare(b[1].datum) || a[1].name.localeCompare(b[1].name, "de-CH"))
    .map(([value, a]) => ({ value, label: `${a.name} (ab ${formatDatum(a.datum === "9999" ? null : a.datum)})` }));
}

const WOCHENTAG = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];

/** «Fr 25.12.2026» (Wochentag hilft bei Produktion nur Mo–Fr). */
export function tagText(iso: string | null): string {
  if (!iso) return "–";
  const [j, m, t] = iso.split("-").map(Number);
  return `${WOCHENTAG[new Date(Date.UTC(j, m - 1, t)).getUTCDay()]} ${formatDatum(iso)}`;
}

/** Zeitfenster eines Bedarfs: «ab sofort bis Fr 25.12.2026», «ab Mo 04.01.2027 bis Fr 08.01.2027» oder, wenn der Vorlauf vorbei ist, «so bald wie möglich (…)». */
export function fensterText(b: Pick<VorausBedarf, "fruehestens" | "spaetestens">, heute: string): string {
  const knapp = knappText(b.spaetestens, heute);
  if (knapp && (!b.fruehestens || b.fruehestens <= heute)) return knapp;
  if (!b.fruehestens) return `[Haltbarkeit] bis ${tagText(b.spaetestens)}`;
  const ab = b.fruehestens <= heute ? "ab sofort" : `ab ${tagText(b.fruehestens)}`;
  return `${ab} bis ${tagText(b.spaetestens)}`;
}

/**
 * Hinweis, wenn der übliche Produktionstag (Anlass minus Vorlauf) schon vorbei ist. Kein «überfällig»
 * (Dominik 05.12.2026: bei gewissen Anlässen wird bewusst im letzten Moment produziert), nur eine Info.
 */
export function knappText(spaetestens: string | null, heute: string): string | null {
  return spaetestens && spaetestens < heute ? `so bald wie möglich (Vorlauf eigentlich bis ${tagText(spaetestens)})` : null;
}

/** Wofür ein Bedarf steht: «Spengler Cup · Spiel 1» oder nur der Kleinanlass. */
export const bedarfTitel = (b: Pick<VorausBedarf, "anlass" | "service" | "produktion">): string =>
  [b.anlass ?? "[Anlass]", b.produktion === "wellen" ? b.service : null].filter(Boolean).join(" · ");

export const ZUSTAND_TEXT: Record<VorausZustand, { text: string; pill: "neutral" | "info" | "ok" | "warn" }> = {
  jetzt: { text: "Jetzt produzierbar", pill: "info" },
  spaeter: { text: "Später", pill: "neutral" },
  gedeckt: { text: "Aus dem Lager", pill: "ok" },
  abgehakt: { text: "Abgehakt", pill: "ok" },
  ohne_menge: { text: "[Menge]", pill: "neutral" },
  ohne_haltbarkeit: { text: "[Haltbarkeit]", pill: "neutral" },
};

export const zustandText = (z: string | null) => ZUSTAND_TEXT[(z ?? "") as VorausZustand] ?? { text: z ?? "–", pill: "neutral" as const };
