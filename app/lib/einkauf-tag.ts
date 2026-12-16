// Einkauf › Für morgen (Wunsch Dominik 16.12.2026): was an einem Produktionstag eingeplant ist, über die Rezepte zu
// Artikeln zusammengezählt (Funktion einkauf_tag in der Datenbank). Grundvorräte (Salz, Mehl, Öl …) fallen weg.
// Hier nur Tag-Auswahl, Gruppierung nach Lieferant, Texte und die Zeile für die Bestellliste.
import type { Database } from "./database.types";
import { formatMengeLesbar } from "./format";

type T = Database["public"]["Tables"];

export type ProduktionZeile = {
  komponente_id: string; komponente: string; bezug: string | null; quelle: "welle" | "kleinanlass" | "termin" | "lager";
  menge: number | null; einheit: string | null; weg: "rezept" | "hauptartikel" | "zukauf" | "offen"; herleitung: string;
};
export type EinkaufPosition = {
  schluessel: string; artikel_id: string | null; artikel: string; zutat: string | null; artikelnummer: string | null;
  einheit: string | null; menge: number | null; menge_bekannt: number | null; preis_pro_einheit: number | null;
  kosten_chf: number | null; lieferant_id: string | null; lieferant: string | null; zukauf: boolean;
  offen_grund: string | null; fuer: string | null; herleitung: string | null; auf_bestellliste: number | null;
};
export type Grundvorrat = { schluessel: string; artikel_id: string | null; artikel: string; zutat: string | null };
export type OhneWeg = { komponente_id: string; komponente: string; bezug: string | null; menge: number | null; einheit: string | null; weg: string };
/** Basiskomponente (Unterrezept mit eigener Komponente, z. B. Gemüsefond): nicht in Rohware aufgelöst (Entscheid Dominik 16.12.). */
export type Basiskomponente = {
  rezept_id: string; komponente: string; menge_kg: number | null; fuer: string | null; herleitung: string | null;
  auch_eingeplant: boolean; im_lager: number | null; lager_einheit: string | null;
};
export type EinkaufTag = {
  tag: string; produktion: ProduktionZeile[]; positionen: EinkaufPosition[]; grundvorrat: Grundvorrat[];
  basiskomponenten?: Basiskomponente[]; ohne_weg: OhneWeg[];
};

/** Lagertext einer Basiskomponente: Bestand und ob er reicht (1 l = 1 kg wie im Planer üblich). */
export function basisLagerText(b: Pick<Basiskomponente, "menge_kg" | "im_lager" | "lager_einheit" | "auch_eingeplant">): string {
  const einheit = b.lager_einheit ?? "kg";
  if (b.auch_eingeplant) return "wird am selben Tag produziert, Zutaten stehen auf der Liste";
  if (b.im_lager == null || b.im_lager <= 0) return "nicht an Lager: eigene Charge einplanen";
  const lager = `${formatMengeLesbar(b.im_lager, einheit)} an Lager`;
  if (b.menge_kg == null) return lager;
  const fehlt = Math.round((b.menge_kg - b.im_lager) * 1000) / 1000;
  return fehlt > 0 ? `${lager}, es fehlen ${formatMengeLesbar(fehlt, einheit)}: eigene Charge einplanen` : `${lager}, reicht`;
}

const isoPlus = (iso: string, tage: number) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + tage);
  return d.toISOString().slice(0, 10);
};
const istWochenende = (iso: string) => [0, 6].includes(new Date(`${iso}T12:00:00Z`).getUTCDay());

/** Nächster Produktionstag nach heute (Mo–Fr): am Freitag, Samstag und Sonntag der Montag. Feiertage nicht berücksichtigt. */
export function naechsterProduktionstag(heute: string): string {
  let t = isoPlus(heute, 1);
  while (istWochenende(t)) t = isoPlus(t, 1);
  return t;
}

/** Schlüssel einer Gruppe: Lieferant, «ohne Lieferant» (Artikel ohne Lieferant) oder «ohne Artikel» (Zutat ohne Artikel). */
export const OHNE_LIEFERANT = "ohne-lieferant";
export const OHNE_ARTIKEL = "ohne-artikel";

export type Gruppe = { schluessel: string; titel: string; lieferant_id: string | null; positionen: EinkaufPosition[] };

/** Nach Lieferant (alphabetisch), dann Artikel ohne Lieferant, dann Zutaten ohne Artikel. Darin nach Artikel. */
export function nachLieferant(positionen: EinkaufPosition[]): Gruppe[] {
  const g = new Map<string, Gruppe>();
  for (const p of positionen) {
    const schluessel = !p.artikel_id ? OHNE_ARTIKEL : p.lieferant_id ?? OHNE_LIEFERANT;
    const titel = schluessel === OHNE_ARTIKEL ? "Ohne Artikel" : schluessel === OHNE_LIEFERANT ? "Ohne Lieferant" : p.lieferant ?? "[Lieferant]";
    const gruppe = g.get(schluessel) ?? { schluessel, titel, lieferant_id: p.artikel_id ? p.lieferant_id : null, positionen: [] };
    gruppe.positionen.push(p);
    g.set(schluessel, gruppe);
  }
  const rang = (s: string) => (s === OHNE_ARTIKEL ? 2 : s === OHNE_LIEFERANT ? 1 : 0);
  for (const x of g.values()) x.positionen.sort((a, b) => a.artikel.localeCompare(b.artikel, "de-CH"));
  return [...g.values()].sort((a, b) => rang(a.schluessel) - rang(b.schluessel) || a.titel.localeCompare(b.titel, "de-CH"));
}

const einheitKurz = (e: string | null) => (e === "Liter" ? "l" : e === "Gramm" ? "g" : e);

/**
 * Menge einer Position: ganz bekannt lesbar («3.85 kg», «450 g»); teilweise bekannt mit Platzhalter («2 kg + [Menge]»);
 * Zutat ohne Artikel als Rezeptmenge («≈ 1.61 kg laut Rezept»).
 */
export function mengeText(p: Pick<EinkaufPosition, "artikel_id" | "menge" | "menge_bekannt" | "einheit">): string {
  const e = einheitKurz(p.einheit);
  if (!p.artikel_id) return p.menge === null ? "[Menge]" : `${formatMengeLesbar(p.menge, "kg")} laut Rezept`;
  if (p.menge !== null) return formatMengeLesbar(p.menge, e);
  if (p.menge_bekannt) return `${formatMengeLesbar(p.menge_bekannt, e)} + [Menge]`;
  return "[Menge]";
}

/** Menge für die Bestellliste: auf 2 Stellen aufgerundet (lieber etwas mehr als zu wenig); unbekannt = offen. */
export function bestellMenge(p: Pick<EinkaufPosition, "menge" | "menge_bekannt">): number | null {
  const m = p.menge ?? null;
  if (m === null || m <= 0) return null;
  return Math.ceil(m * 100 - 1e-9) / 100;
}

const WOCHENTAGE = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
export function tagKurz(iso: string): string {
  const [, m, t] = iso.split("-");
  return `${WOCHENTAGE[new Date(`${iso}T12:00:00Z`).getUTCDay()]} ${t}.${m}.`;
}

const BEMERKUNG_MAX = 200;

/** Zeile für bestell_position: Artikel mit Nummer und Lieferant, Bemerkung «Produktion Do 17.12.: Kalbshackbraten». */
export function bestellZeile(p: EinkaufPosition, tag: string, kuerzel: string): T["bestell_position"]["Insert"] {
  const bemerkung = `Produktion ${tagKurz(tag)}${p.fuer ? `: ${p.fuer}` : ""}`;
  return {
    bezeichnung: p.artikel.slice(0, 200),
    artikel_id: p.artikel_id,
    artikelnummer: p.artikelnummer,
    menge: bestellMenge(p),
    einheit: p.artikel_id ? einheitKurz(p.einheit) : p.menge !== null ? "kg" : null,
    lieferant_id: p.artikel_id ? p.lieferant_id : null,
    bemerkung: bemerkung.length > BEMERKUNG_MAX ? `${bemerkung.slice(0, BEMERKUNG_MAX - 1)}…` : bemerkung,
    kuerzel: kuerzel || null,
  };
}

/** «Welle» usw. als kurzer Text in der Liste der Produktion. */
export function quelleText(q: ProduktionZeile["quelle"]): string {
  return q === "welle" ? "laut Wellenplan" : q === "kleinanlass" ? "Kleinanlass" : q === "termin" ? "eingeplant" : "ans Lager";
}
