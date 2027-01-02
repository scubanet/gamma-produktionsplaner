// Vorausplanung (Wunsch Dominik 19.12.2026): pro Produkt über alle kommenden Anlässe, was noch zu produzieren ist und
// was schon heute produziert werden kann. Bedarf, Lager, Fehlmenge und Zeitfenster rechnet die Datenbank
// (Funktionen vorausplanung / vorausplanung_produkt, Views vorausplanung_bedarf / vorausplanung_uebersicht,
// Migration 20261219084930); hier wird nur gefiltert, sortiert und beschriftet.
import { formatDatum } from "./format";
import { suchen } from "./suche";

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

// --- Suchen und Sortieren (Wunsch Dominik 02.01.2027: «So ist es fast unmöglich, etwas zu finden.») ---

const produktNr = (p: Pick<VorausProdukt, "produkt_nr">) => (p.produkt_nr === null ? null : `P${String(p.produkt_nr).padStart(4, "0")}`);

/** Produkte suchen: nach Name, Produktnummer, Kategorie oder Gericht. Treffer im Namen zuerst, sonst bleibt die Reihenfolge. */
export function vorausSuchen(produkte: VorausProdukt[], suche: string, gerichte: (p: VorausProdukt) => string[]): VorausProdukt[] {
  if (!suche.trim()) return produkte;
  const treffer = suchen(produkte, suche, (p) => [p.produkt, produktNr(p), p.kategorie, ...gerichte(p)]);
  const imNamen = new Set(suchen(treffer, suche, (p) => [p.produkt]));
  return [...treffer.filter((p) => imNamen.has(p)), ...treffer.filter((p) => !imNamen.has(p))];
}

/** Gerichte, die zur Suche passen, zuerst: in der Kurzfassung sieht man so, warum ein Produkt ein Treffer ist. */
export function gerichteGesucht(gerichte: string[], suche: string): string[] {
  const passend = new Set(suche.trim() ? suchen(gerichte, suche, (g) => [g]) : []);
  return [...gerichte.filter((g) => passend.has(g)), ...gerichte.filter((g) => !passend.has(g))];
}

export type Sortierung = "dringend" | "menge" | "name";

export const SORTIERUNGEN: { value: Sortierung; label: string }[] = [
  { value: "dringend", label: "Was zuerst drängt" },
  { value: "menge", label: "Gesamtmenge, grösste zuerst" },
  { value: "name", label: "Name A–Z" },
];

/** Gemerkte Wahl aus dem Gerät; Unbekanntes ergibt die Vorgabe «Was zuerst drängt». */
export const sortierungLesen = (text: string | null): Sortierung => SORTIERUNGEN.find((x) => x.value === text)?.value ?? "dringend";

/**
 * Liste umsortieren. «dringend» lässt die Reihenfolge von produkteFuer stehen. Gesamtmenge = Bedarf über alle Anlässe;
 * kg und Liter zusammen zuerst, dann Stück und andere Einheiten je für sich (nicht vergleichbar), ohne Menge zuletzt.
 */
export function vorausSortieren(produkte: VorausProdukt[], nach: Sortierung): VorausProdukt[] {
  if (nach === "dringend") return produkte;
  const name = (a: VorausProdukt, b: VorausProdukt) => (a.produkt ?? "").localeCompare(b.produkt ?? "", "de-CH");
  if (nach === "name") return [...produkte].sort(name);
  const rang = (p: VorausProdukt) => (!p.menge_bedarf ? 2 : p.gruppe === "kg|l" ? 0 : 1);
  return [...produkte].sort(
    (a, b) => rang(a) - rang(b) || (rang(a) === 1 ? (a.gruppe ?? "").localeCompare(b.gruppe ?? "") : 0) || (b.menge_bedarf ?? 0) - (a.menge_bedarf ?? 0) || name(a, b),
  );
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

// --- Einplanen aus der Vorausplanung (Wunsch Dominik 19.12.2026: «Button hinten an die Linie») ---
// Geplant wird mit dem gleichen Termin wie in «Heute», Stand und Küchenpass (Tabelle produktion_termin): pro Welle bzw.
// Kleinanlass und Komponente. Vorgeschlagen werden Tag und fehlende Menge des Bedarfs; beides lässt sich im Dialog ändern.

/** Bedarf, der noch produziert werden muss (fehlt etwas, Fenster jetzt oder später). */
export const einplanbar = (b: Pick<VorausBedarf, "zustand" | "menge_fehlt">): boolean =>
  (b.zustand === "jetzt" || b.zustand === "spaeter") && (b.menge_fehlt ?? 0) > 0;

/**
 * Erster Bedarf eines Produkts, der noch fehlt: Ziel des Knopfs in der Produktzeile. Schon ganz Eingeplantes kommt
 * zuletzt, damit der Knopf auf das zeigt, was noch zu planen ist.
 */
export function ersterEinplanbarer<T extends Pick<VorausBedarf, "zustand" | "menge_fehlt" | "datum">>(bedarfe: T[], eingeplant: (b: T) => boolean = () => false): T | null {
  return (
    [...bedarfe]
      .filter(einplanbar)
      .sort((a, b) => Number(eingeplant(a)) - Number(eingeplant(b)) || (a.datum ?? "").localeCompare(b.datum ?? ""))[0] ?? null
  );
}

const wochentag = (iso: string) => new Date(`${iso}T12:00:00Z`).getUTCDay();
const plusTage = (iso: string, n: number) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
/** Samstag oder Sonntag auf den Montag danach (produziert wird Mo–Fr). */
export function aufWerktag(iso: string): string {
  const w = wochentag(iso);
  return w === 6 ? plusTage(iso, 2) : w === 0 ? plusTage(iso, 1) : iso;
}

/**
 * Vorgeschlagener Produktionstag: der nächste Werktag nach heute (wie sonst beim Einplanen), aber
 *  - nicht nach dem spätesten Produktionstag (sonst meldet die Kontrolle den eigenen Vorschlag als «zu spät eingeplant»;
 *    Befund Code-Review 19.12.2026). Ist der späteste Tag heute oder schon vorbei: heute («so bald wie möglich»).
 *  - nicht vor «frühestens» (sonst hält es nicht bis zum Anlass). Das geht vor, wenn sich beides widerspricht.
 * Ist der Anlass vor dem nächsten Werktag, heute.
 */
export function einplanenTag(b: Pick<VorausBedarf, "fruehestens" | "spaetestens" | "datum">, heute: string): string {
  let tag = aufWerktag(plusTage(heute, 1));
  if (b.spaetestens) {
    const grenze = b.spaetestens > heute ? b.spaetestens : heute;
    if (tag > grenze) tag = grenze;
  }
  if (b.fruehestens && b.fruehestens > tag) return aufWerktag(b.fruehestens);
  // Kommt der Tag erst am oder nach dem Anlass (z. B. Samstag für Sonntag), dann heute (Wochenendarbeit bei Spezialanlässen).
  return b.datum && tag >= b.datum ? heute : tag;
}

/** Fehlmenge als Vorschlag im Feld «Menge» (Punkt als Dezimaltrenner, ohne Nullen am Ende). */
export function einplanenMenge(b: Pick<VorausBedarf, "menge_fehlt">): string {
  const n = Number(b.menge_fehlt ?? 0);
  return n > 0 ? String(Math.round(n * 1000) / 1000) : "";
}

// --- Gerichte (Wunsch Dominik 19.12.2026: «Wenn ich einfach Fenchel sehe, weiss ich nicht, wo er hinkommt.») ---
// Die Datenbank liefert pro Produkt und Bedarf die Gerichte (View vorausplanung_gericht); hier nur zusammengeführt.

export type VorausGericht = { produkt_id: string | null; anlass_id: string | null; service_id: string | null; gerichte: string[] | null };

/** Schlüssel eines Bedarfs: Wellen-Anlass pro Service, Kleinanlass ohne Service. */
export const bedarfSchluessel = (b: { produkt_id: string | null; anlass_id: string | null; service_id: string | null }) =>
  `${b.produkt_id}|${b.anlass_id}|${b.service_id ?? ""}`;

export function gerichteNach(zeilen: VorausGericht[]): Map<string, string[]> {
  const m = new Map<string, string[]>();
  for (const z of zeilen) m.set(bedarfSchluessel(z), z.gerichte ?? []);
  return m;
}

/** Gerichte mehrerer Bedarfe ohne Doppelte, in der Reihenfolge der Bedarfe (nach Datum). */
export function gerichteVon(bedarfe: Pick<VorausBedarf, "produkt_id" | "anlass_id" | "service_id">[], nach: Map<string, string[]>): string[] {
  const alle: string[] = [];
  for (const b of bedarfe) for (const g of nach.get(bedarfSchluessel(b)) ?? []) if (!alle.includes(g)) alle.push(g);
  return alle;
}

/** Kurzfassung für die Produktzeile: die ersten Gerichte, Rest als «+ n weitere». */
export function gerichteKurz(gerichte: string[], max = 3): string | null {
  if (!gerichte.length) return null;
  const rest = gerichte.length - max;
  return gerichte.slice(0, max).join(" · ") + (rest > 0 ? ` · + ${rest} weitere` : "");
}

// --- Schon eingeplant (Wunsch Dominik 29.12.2026: farbig zeigen, was schon geplant ist) ---
// View vorausplanung_geplant_heute: nur Bedarfe, für die etwas eingeplant ist. Ohne Zeile ist nichts eingeplant.

export type VorausGeplant = {
  produkt_id: string | null;
  gruppe: string | null;
  anlass_id: string | null;
  service_id: string | null;
  einheit: string | null;
  stand: string | null;
  menge_geplant: number | null;
  menge_offen: number | null;
  geplant_am: string | null;
  produkt_stand: string | null;
  produkt_menge_geplant: number | null;
  produkt_menge_offen: number | null;
  herleitung: string | null;
};

const geplantSchluessel = (b: Parameters<typeof bedarfSchluessel>[0] & { gruppe: string | null }) => `${bedarfSchluessel(b)}|${b.gruppe}`;

export type Geplant = {
  /** Eingeplantes zum ganzen Produkt (irgendeine seiner Zeilen, die Produktfelder sind überall gleich). */
  produkt: (p: { produkt_id: string | null; gruppe: string | null }) => VorausGeplant | null;
  bedarf: (b: VorausBedarf) => VorausGeplant | null;
};

export function geplantNach(zeilen: VorausGeplant[]): Geplant {
  const produkte = new Map(zeilen.map((z) => [produktSchluessel(z), z]));
  const bedarfe = new Map(zeilen.map((z) => [geplantSchluessel(z), z]));
  return { produkt: (p) => produkte.get(produktSchluessel(p)) ?? null, bedarf: (b) => bedarfe.get(geplantSchluessel(b)) ?? null };
}

/** Farbe der Zeile: ganz eingeplant grün, teilweise gelb, sonst keine. */
export const geplantKlasse = (stand: string | null | undefined): string =>
  stand === "eingeplant" ? " pl-geplant pl-geplant--ganz" : stand === "teilweise" ? " pl-geplant pl-geplant--teil" : "";
