import { fehlerText as allgemeinerText } from "./fehler";
import { komponentenTreffer } from "./komponenten-abgleich";
// Anlass mit Services, Menülinien und Karten (Aufgabe 6). Mengen und Bedarf rechnen die Views
// anlass_komponente_bedarf und produktionsliste; die App pflegt nur die Eingaben.
import type { Database } from "./database.types";

type T = Database["public"]["Tables"];
export type Anlass = Pick<
  T["anlass"]["Row"],
  | "id" | "nummer" | "name" | "kunde" | "datum" | "datum_bis" | "ort" | "gaeste" | "vorlauf_tage"
  | "saison_id" | "status" | "betrieb" | "angebotsform" | "bemerkung" | "produktion" | "sicherheitskontrolle"
>;
export type Service = T["service"]["Row"];
export type Menuelinie = T["menuelinie"]["Row"];
export type LinieGericht = T["menuelinie_gericht"]["Row"];
export type LinieKomponente = T["menuelinie_komponente"]["Row"];
export type Karte = T["karte"]["Row"];
export type KartenPosition = T["karte_position"]["Row"];

export const ANLASS_SPALTEN = "id, nummer, name, kunde, datum, datum_bis, ort, gaeste, vorlauf_tage, saison_id, status, betrieb, angebotsform, bemerkung, produktion, sicherheitskontrolle";

/** Status ausser «offerte»: Offerten werden unter Offerten geführt und über «Offerte bestätigen» zum Anlass. */
export const STATUS: { wert: string; label: string; pill: "ok" | "info" | "warn" | "neutral" }[] = [
  { wert: "option", label: "Option", pill: "warn" },
  { wert: "bestaetigt", label: "Bestätigt", pill: "ok" },
  { wert: "durchgefuehrt", label: "Durchgeführt", pill: "info" },
  { wert: "abgerechnet", label: "Abgerechnet", pill: "neutral" },
];
/** Filter der Anlassliste: «Offen» (Standard), «Archiv» und «Alle», danach die einzelnen Status. */
export const FILTER_OFFEN = "";
export const FILTER: { value: string; label: string; status: string[] | null }[] = [
  { value: FILTER_OFFEN, label: "Offen (Option, Bestätigt)", status: ["option", "bestaetigt"] },
  { value: "archiv", label: "Archiv (Durchgeführt, Abgerechnet)", status: ["durchgefuehrt", "abgerechnet"] },
  { value: "alle", label: "Alle Status", status: null },
  ...STATUS.map((s) => ({ value: s.wert, label: `Nur ${s.label}`, status: [s.wert] })),
];
export function imFilter(status: string, filter: string): boolean {
  const f = FILTER.find((x) => x.value === filter) ?? FILTER[0];
  return f.status === null || f.status.includes(status);
}

export const statusLabel = (s: string) => STATUS.find((x) => x.wert === s)?.label ?? s;
export const statusPill = (s: string) => STATUS.find((x) => x.wert === s)?.pill ?? "neutral";

/** Produktion in den Wellen der Saison oder pro Anlass (Kleinanlass, Küchenpass «Kleinanlässe»). Ein Kleinanlass hat keine Saison. */
export const PRODUKTION: { wert: string; label: string }[] = [
  { wert: "wellen", label: "in Wellen (Saison)" },
  { wert: "anlass", label: "pro Anlass (Kleinanlass)" },
];
export const produktionLabel = (p: string) => PRODUKTION.find((x) => x.wert === p)?.label ?? p;

export type Kopf = {
  nummer: string; name: string; kunde: string; datum: string; datum_bis: string; ort: string; gaeste: string;
  vorlauf_tage: string; saison_id: string; status: string; betrieb: string; angebotsform: string; bemerkung: string; produktion: string;
  /** Jede Kiste wird am Zugang einzeln geröntgt (z.B. WEF Davos): Scan «Kontrolle», Hinweis bei Paletten. */
  sicherheitskontrolle: boolean;
};

const text = (v: string | null | undefined) => v ?? "";
const leer = (s: string) => (s.trim() === "" ? null : s.trim());

export function kopfAus(a: Anlass): Kopf {
  return {
    nummer: text(a.nummer), name: a.name, kunde: text(a.kunde), datum: text(a.datum), datum_bis: text(a.datum_bis),
    ort: text(a.ort), gaeste: a.gaeste === null ? "" : String(a.gaeste), vorlauf_tage: String(a.vorlauf_tage),
    saison_id: text(a.saison_id), status: a.status, betrieb: text(a.betrieb), angebotsform: text(a.angebotsform), bemerkung: text(a.bemerkung),
    produktion: a.produktion, sicherheitskontrolle: !!a.sicherheitskontrolle,
  };
}

/** Ganze Zahl in einem Bereich; leer = null; ungültig = undefined. */
export function ganzzahl(t: string, min: number, max: number): number | null | undefined {
  const s = t.trim();
  if (s === "") return null;
  if (!/^\d+$/.test(s)) return undefined;
  const n = Number(s);
  return n >= min && n <= max ? n : undefined;
}

/** Dezimalzahl ≥ 0 mit bis zu 2 Stellen (Menge pro Gast, Preis); leer = null; ungültig = undefined. */
export function dezimal(t: string, max = 1_000_000): number | null | undefined {
  const s = t.trim().replace(",", ".");
  if (s === "") return null;
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return undefined;
  const n = Number(s);
  return n <= max ? n : undefined;
}

export function kopfUpdate(k: Kopf): { update: T["anlass"]["Update"] } | { fehler: string } {
  if (k.name.trim() === "") return { fehler: "Anlass: bitte eine Bezeichnung eingeben." };
  const gaeste = ganzzahl(k.gaeste, 1, 100000);
  if (gaeste === undefined) return { fehler: "Gäste: ganze Zahl ab 1, oder leer." };
  const vorlauf = ganzzahl(k.vorlauf_tage, 0, 60);
  if (vorlauf === undefined || vorlauf === null) return { fehler: "Vorlauf: ganze Zahl Tage von 0 bis 60." };
  if (k.datum && k.datum_bis && k.datum_bis < k.datum) return { fehler: "Datum bis liegt vor dem Datum." };
  if (!STATUS.some((s) => s.wert === k.status)) return { fehler: "Status wählen." };
  if (!PRODUKTION.some((p) => p.wert === k.produktion)) return { fehler: "Produktion wählen." };
  const klein = k.produktion === "anlass";
  return {
    update: {
      nummer: leer(k.nummer), name: k.name.trim(), kunde: leer(k.kunde), datum: k.datum || null, datum_bis: k.datum_bis || null,
      ort: leer(k.ort), gaeste, vorlauf_tage: vorlauf, saison_id: klein ? null : k.saison_id || null, status: k.status, produktion: k.produktion,
      betrieb: k.betrieb || null, angebotsform: k.angebotsform || null, bemerkung: leer(k.bemerkung),
      sicherheitskontrolle: k.sicherheitskontrolle,
    },
  };
}

/** Gerichte einer Menülinie nach Gang, in der Reihenfolge der Erfassung (wie im Blatt Spengler Cup). */
export function gerichteNachGang(gerichte: LinieGericht[]): { gang: string; gerichte: LinieGericht[] }[] {
  const out: { gang: string; gerichte: LinieGericht[] }[] = [];
  for (const g of [...gerichte].sort((a, b) => a.reihenfolge - b.reihenfolge)) {
    const grp = out.find((x) => x.gang === g.gang);
    if (grp) grp.gerichte.push(g);
    else out.push({ gang: g.gang, gerichte: [g] });
  }
  return out;
}

/** Datum von–bis als Text: «26.12.2026–31.12.2026», eintägig ohne Bindestrich, fehlend [Datum]. */
export function zeitraum(von: string | null, bis: string | null, fmt: (iso: string) => string): string {
  if (!von) return "[Datum]";
  return bis && bis !== von ? `${fmt(von)}–${fmt(bis)}` : fmt(von);
}

export function fehlerText(e: { message: string; code?: string }): string {
  if (e.code === "23505" && /anlass_nummer_key/.test(e.message)) return "Diese Anlassnummer gibt es schon.";
  if (e.code === "23505" && /service_anlass_id_name_key/.test(e.message)) return "Einen Service mit diesem Namen gibt es schon.";
  if (e.code === "23505" && /menuelinie_anlass_id_name_key/.test(e.message)) return "Eine Menülinie mit diesem Namen gibt es schon.";
  if (e.code === "23503" && /service_menuelinie_id_fkey/.test(e.message)) return "Die Menülinie wird noch von Services verwendet. Zuerst die Services umstellen.";
  return allgemeinerText(e);
}

/** Rubriken in der Reihenfolge ihres ersten Auftretens, darin nach Reihenfolge. */
export function nachRubrik(p: KartenPosition[]): { rubrik: string; positionen: KartenPosition[] }[] {
  const out: { rubrik: string; positionen: KartenPosition[] }[] = [];
  for (const x of [...p].sort((a, b) => a.reihenfolge - b.reihenfolge)) {
    const r = x.rubrik ?? "Ohne Rubrik";
    const g = out.find((y) => y.rubrik === r);
    if (g) g.positionen.push(x);
    else out.push({ rubrik: r, positionen: [x] });
  }
  return out;
}

/** Datum mehrerer Services in einem Schritt: nur die geänderten, leer = Datum entfernen. */
export function geaenderteDaten(services: Pick<Service, "id" | "name" | "datum">[], werte: Record<string, string>): { id: string; name: string; datum: string | null }[] {
  return services
    .filter((s) => s.id in werte && (werte[s.id] || null) !== (s.datum ?? null))
    .map((s) => ({ id: s.id, name: s.name, datum: werte[s.id] || null }));
}

/**
 * Vorschlag für einen neuen Service. Ein Service ist ein Termin mit Gästen und Menülinie, kein Spiel:
 * Beim ersten übernimmt er Datum und Gäste des Anlasses (ein eintägiger Anlass braucht nur diesen einen),
 * danach die Gäste des letzten Services und kein Datum.
 */
export function serviceVorschlag(
  anlass: Pick<Anlass, "datum" | "gaeste">,
  services: Pick<Service, "gaeste" | "reihenfolge">[],
): { datum: string; gaeste: string } {
  const letzter = [...services].sort((a, b) => b.reihenfolge - a.reihenfolge)[0];
  if (!letzter) return { datum: anlass.datum ?? "", gaeste: anlass.gaeste == null ? "" : String(anlass.gaeste) };
  return { datum: "", gaeste: String(letzter.gaeste) };
}

/** Erstes ungültiges Datum (nicht JJJJ-MM-TT oder kein Kalendertag) oder null. */
export function ungueltigesDatum(werte: Record<string, string>): string | null {
  return Object.values(werte).find((w) => w !== "" && !(/^\d{4}-\d{2}-\d{2}$/.test(w) && !Number.isNaN(Date.parse(w)))) ?? null;
}

/** Adresse der Rezeptkarte; null ohne Rezept. */
export const rezeptHref = (slug: string | null | undefined): string | null => (slug ? `/rezepte/?r=${encodeURIComponent(slug)}` : null);

/** Slug des Rezepts je Komponente bzw. Katalog-Gericht (Schlüssel = deren id); ohne verknüpftes Rezept kein Eintrag. */
export function rezeptSlugs(verknuepft: { id: string; rezept_id: string | null }[], rezepte: { id: string; slug: string }[]): Map<string, string> {
  const slug = new Map(rezepte.map((r) => [r.id, r.slug]));
  const out = new Map<string, string>();
  for (const v of verknuepft) {
    const s = v.rezept_id ? slug.get(v.rezept_id) : undefined;
    if (s) out.set(v.id, s);
  }
  return out;
}

/**
 * Dialog «Anlass erfassen»: leer beginnen (anlass_anlegen: Anlass, Menülinie «Menü», erster Service) oder einen
 * bestehenden Anlass als Vorlage kopieren (anlass_kopieren: Menülinien, Gerichte, Mengen, Services, Geschirr).
 * Kunde, Ort, Produktion und Saison kommen beim Kopieren aus der Vorlage und lassen sich danach im Kopf ändern.
 */
export type Erfassen = {
  vorlage: string; name: string; datum: string; gaeste: string; kunde: string; ort: string;
  produktion: string; saison_id: string; status: string;
};

export const ERFASSEN_LEER: Erfassen = {
  vorlage: "", name: "", datum: "", gaeste: "", kunde: "", ort: "", produktion: "anlass", saison_id: "", status: "bestaetigt",
};

export type ErfassenAufruf =
  | { fn: "anlass_anlegen"; args: { p_name: string; p_datum: string; p_gaeste: number; p_produktion: string; p_saison?: string; p_kunde?: string; p_ort?: string; p_status: string } }
  | { fn: "anlass_kopieren"; args: { p_quelle: string; p_name: string; p_datum: string; p_gaeste?: number; p_status: string } };

export function erfassenAufruf(e: Erfassen): ErfassenAufruf | { fehler: string } {
  const name = e.name.trim();
  if (name === "") return { fehler: "Anlass: bitte eine Bezeichnung eingeben, z.B. «Weihnachtsessen Muster AG»." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(e.datum) || Number.isNaN(Date.parse(e.datum))) return { fehler: "Datum im Kalender wählen." };
  if (e.status !== "option" && e.status !== "bestaetigt") return { fehler: "Status: Option oder Bestätigt." };
  const gaeste = ganzzahl(e.gaeste, 1, 100000);
  if (gaeste === undefined) return { fehler: "Gäste: ganze Zahl ab 1." };
  if (e.vorlage) {
    return { fn: "anlass_kopieren", args: { p_quelle: e.vorlage, p_name: name, p_datum: e.datum, ...(gaeste === null ? {} : { p_gaeste: gaeste }), p_status: e.status } };
  }
  if (gaeste === null) return { fehler: "Gäste: ganze Zahl ab 1." };
  if (!PRODUKTION.some((p) => p.wert === e.produktion)) return { fehler: "Produktion wählen." };
  const wellen = e.produktion === "wellen";
  if (wellen && !e.saison_id) return { fehler: "Saison wählen: ein Anlass in Wellen gehört zu einer Saison. Ohne Saison «pro Anlass (Kleinanlass)» wählen." };
  const kunde = e.kunde.trim();
  const ort = e.ort.trim();
  return {
    fn: "anlass_anlegen",
    args: {
      p_name: name, p_datum: e.datum, p_gaeste: gaeste, p_produktion: e.produktion, ...(wellen ? { p_saison: e.saison_id } : {}),
      ...(kunde ? { p_kunde: kunde } : {}), ...(ort ? { p_ort: ort } : {}), p_status: e.status,
    },
  };
}

/** Vorschlag beim Kopieren: Name der Vorlage ohne Datum am Ende, Gäste der Vorlage. */
export function kopieVorschlag(v: Pick<Anlass, "id" | "name" | "gaeste">): Pick<Erfassen, "vorlage" | "name" | "gaeste"> {
  const name = v.name.replace(/[\s_,–-]*\d{1,2}\.\s?\d{1,2}\.(\d{2,4})?\s*$/, "").trim();
  return { vorlage: v.id, name: name || v.name, gaeste: v.gaeste == null ? "" : String(v.gaeste) };
}

/** Komponente aus der Kollektion, zur Auswahl beim Hinzufügen zu einem Gericht der Menülinie. */
export type KomponenteWahl = { id: string; name: string; kategorie: string };

/** Treffer für die Suche: Name enthält alle Wörter (Gross/Klein egal), kürzere Namen zuerst; höchstens max. Ohne Treffer die ähnlichsten Namen («Grisini» findet Grissini). */
export function komponenteSuchen(liste: KomponenteWahl[], text: string, max = 20): KomponenteWahl[] {
  const woerter = text.trim().toLocaleLowerCase("de-CH").split(/\s+/).filter(Boolean);
  if (!woerter.length) return [];
  const treffer = liste
    .filter((k) => {
      const n = k.name.toLocaleLowerCase("de-CH");
      return woerter.every((w) => n.includes(w));
    })
    .sort((a, b) => a.name.length - b.name.length || a.name.localeCompare(b.name, "de-CH"))
    .slice(0, max);
  return treffer.length ? treffer : komponentenTreffer(text, liste).map(({ id, name, kategorie }) => ({ id, name, kategorie }));
}

/** Dialog «Komponente hinzufügen»: bestehende Komponente oder neue (Name, Kategorie), Menge pro Gast und Einheit. */
export type KomponenteForm = { modus: "bestehend" | "neu"; komponenteId: string; name: string; kategorie: string; menge: string; einheit: string };

export function komponenteAufruf(linieGericht: string, f: KomponenteForm):
  | { args: { p_linie_gericht: string; p_komponente?: string; p_neu_name?: string; p_neu_kategorie?: string; p_menge?: number; p_einheit: string } }
  | { fehler: string } {
  if (!["g", "ml", "Stk"].includes(f.einheit)) return { fehler: "Einheit: g, ml oder Stk." };
  const menge = dezimal(f.menge, 100000);
  if (menge === undefined) return { fehler: "Menge pro Gast: Zahl ab 0 mit höchstens 2 Stellen, oder leer für [Menge]." };
  const m = menge === null ? {} : { p_menge: menge };
  if (f.modus === "bestehend") {
    if (!f.komponenteId) return { fehler: "Komponente in der Liste wählen, oder «neue Komponente» anlegen." };
    return { args: { p_linie_gericht: linieGericht, p_komponente: f.komponenteId, ...m, p_einheit: f.einheit } };
  }
  const name = f.name.trim();
  if (!name) return { fehler: "Name der neuen Komponente eingeben." };
  if (!f.kategorie) return { fehler: "Kategorie der neuen Komponente wählen." };
  return { args: { p_linie_gericht: linieGericht, p_neu_name: name, p_neu_kategorie: f.kategorie, ...m, p_einheit: f.einheit } };
}

/** Prüfhinweis zur Vollständigkeit (View anlass_pruefhinweis). */
export type Pruefhinweis = { code: string; farbe: string; text: string; bezug: string | null; rang: number };
export type HinweisGruppe = { code: string; farbe: string; text: string; anzahl: number; beispiele: string[]; weitere: number };

/** Hinweise je Regel zusammenfassen, in der Reihenfolge der Regeln; höchstens max Beispiele je Regel. */
export function hinweiseGruppieren(liste: Pruefhinweis[], max = 5): HinweisGruppe[] {
  const gruppen = new Map<string, HinweisGruppe & { rang: number }>();
  for (const h of liste) {
    const g = gruppen.get(h.code) ?? { code: h.code, farbe: h.farbe, text: h.text, anzahl: 0, beispiele: [], weitere: 0, rang: h.rang };
    g.anzahl++;
    if (h.bezug) g.beispiele.push(h.bezug);
    gruppen.set(h.code, g);
  }
  return [...gruppen.values()]
    .sort((a, b) => a.rang - b.rang)
    .map((g) => {
      const sortiert = [...new Set(g.beispiele)].sort((a, b) => a.localeCompare(b, "de-CH"));
      return { code: g.code, farbe: g.farbe, text: g.text, anzahl: g.anzahl, beispiele: sortiert.slice(0, max), weitere: Math.max(0, sortiert.length - max) };
    });
}
