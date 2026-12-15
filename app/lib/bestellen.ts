// Bestellen (Entscheid Dominik 06.12.2026): Jeder in der Küche setzt Produkte auf die Bestellliste, am Ende des Tages
// bestellen Admins oder freigeschaltete Personen pro Lieferant und markieren «bestellt». Verfolgt nur bis «bestellt».
// Tabellen bestell_position, bestellung; Funktionen bestellen, bestellung_zuruecknehmen, darf_bestellen.
// Hier nur Prüfung, Gruppierung und die Texte zum Kopieren und für die Mail.
import type { Database } from "./database.types";
import { formatDatum } from "./format";

type T = Database["public"]["Tables"];
export type Position = T["bestell_position"]["Row"];
export type Bestellung = T["bestellung"]["Row"];
export type BestellLieferant = Pick<T["lieferant"]["Row"], "id" | "name" | "bestellweg" | "shop_url" | "email" | "telefon" | "liefertage" | "bestellschluss_stunde" | "aktiv">;
export type KatalogArtikel = { id: string; name: string; artikelnummer: string | null; einheit: string | null; lieferant_id: string | null };

export const BESTELLWEGE: { value: string; label: string }[] = [
  { value: "webshop", label: "Webshop" },
  { value: "app", label: "App des Lieferanten" },
  { value: "mail", label: "Mail" },
  { value: "telefon", label: "Telefon" },
  { value: "andere", label: "Anders" },
];

export const bestellwegLabel = (w: string | null | undefined) => BESTELLWEGE.find((b) => b.value === w)?.label ?? "[Bestellweg]";

export const BEZEICHNUNG_MAX = 200;

export type PositionFormular = { bezeichnung: string; artikel: KatalogArtikel | null; menge: string; einheit: string; lieferant: string; bemerkung: string };

export const leeresFormular = (): PositionFormular => ({ bezeichnung: "", artikel: null, menge: "", einheit: "", lieferant: "", bemerkung: "" });

/** Menge mit Komma oder Punkt; leer = offen. */
export function mengeLesen(t: string): number | null | undefined {
  const s = t.trim().replace(",", ".");
  if (!s) return null;
  if (!/^\d+(\.\d{1,3})?$/.test(s)) return undefined;
  const n = Number(s);
  return n > 0 ? n : undefined;
}

/** Eingabe prüfen und in eine Zeile für bestell_position umwandeln. Der Artikel aus dem Katalog bringt Nummer und Lieferant mit. */
export function positionDaten(f: PositionFormular, kuerzel: string): { daten: T["bestell_position"]["Insert"] } | { fehler: string } {
  const bezeichnung = (f.artikel?.name ?? f.bezeichnung).trim();
  if (!bezeichnung) return { fehler: "Bitte eintragen, was bestellt werden soll." };
  if (bezeichnung.length > BEZEICHNUNG_MAX) return { fehler: `Höchstens ${BEZEICHNUNG_MAX} Zeichen.` };
  const menge = mengeLesen(f.menge);
  if (menge === undefined) return { fehler: "Menge: Zahl grösser als 0, z.B. 2 oder 1,5. Leer lassen, wenn noch offen." };
  return {
    daten: {
      bezeichnung,
      artikel_id: f.artikel?.id ?? null,
      artikelnummer: f.artikel?.artikelnummer ?? null,
      menge,
      einheit: f.einheit.trim() || null,
      lieferant_id: f.lieferant || f.artikel?.lieferant_id || null,
      bemerkung: f.bemerkung.trim() || null,
      kuerzel: kuerzel || null,
    },
  };
}

/** «5 l», «2», «[Menge]». */
export function mengeText(p: Pick<Position, "menge" | "einheit">): string {
  if (p.menge === null) return "[Menge]";
  const zahl = String(Number(p.menge)).replace(".", ",");
  return p.einheit ? `${zahl} ${p.einheit}` : zahl;
}

export type LieferantGruppe = { lieferant: BestellLieferant | null; positionen: Position[] };

/** Offene Positionen nach Lieferant; ohne Lieferant am Schluss. Darin älteste zuerst. */
export function nachLieferant(positionen: Position[], lieferanten: BestellLieferant[]): LieferantGruppe[] {
  const g = new Map<string, Position[]>();
  for (const p of positionen) g.set(p.lieferant_id ?? "", [...(g.get(p.lieferant_id ?? "") ?? []), p]);
  return [...g.entries()]
    .map(([id, ps]) => ({ lieferant: lieferanten.find((l) => l.id === id) ?? null, positionen: ps.sort((a, b) => a.erfasst_am.localeCompare(b.erfasst_am)) }))
    .sort((a, b) => (a.lieferant ? 0 : 1) - (b.lieferant ? 0 : 1) || (a.lieferant?.name ?? "").localeCompare(b.lieferant?.name ?? "", "de-CH"));
}

/** Eine Zeile pro Position zum Kopieren in den Webshop: «Artikelnr. · Menge · Bezeichnung». Ohne Nummer fällt sie weg. */
export function kopierText(positionen: Position[]): string {
  return positionen.map((p) => [p.artikelnummer, mengeText(p), p.bezeichnung, p.bemerkung ? `(${p.bemerkung})` : null].filter(Boolean).join("\t")).join("\n");
}

/** Mail an den Lieferanten als mailto-Link (Mail-Programm öffnet einen Entwurf). Ohne Adresse: null. */
export function mailLink(l: Pick<BestellLieferant, "email" | "name">, positionen: Position[], heute: string): string | null {
  if (!l.email) return null;
  const betreff = `Bestellung GAMMA Catering vom ${formatDatum(heute)}`;
  const text = ["Guten Tag", "", "Wir bestellen:", "", ...positionen.map((p) => `- ${mengeText(p)} ${p.bezeichnung}${p.artikelnummer ? ` (Art. ${p.artikelnummer})` : ""}${p.bemerkung ? `, ${p.bemerkung}` : ""}`), "", "Freundliche Grüsse", "GAMMA Catering"].join("\n");
  return `mailto:${encodeURIComponent(l.email)}?subject=${encodeURIComponent(betreff)}&body=${encodeURIComponent(text)}`;
}

/** Nur https-Links gelten als Shop (gleiche Regel wie in der Datenbank). */
export const shopLink = (url: string | null | undefined) => (url && /^https:\/\/\S+$/.test(url) ? url : null);

/** Bestellschluss heute als Hinweis («Bestellschluss heute 14 Uhr»); kein Liefertag morgen oder ohne Liefertage: null. Tolerant, keine Warnung. */
export function bestellschlussHinweis(l: Pick<BestellLieferant, "liefertage" | "bestellschluss_stunde">, jetzt: Date): string | null {
  if (!l.liefertage?.length) return null;
  const morgen = new Date(jetzt.getTime() + 86_400_000);
  const tag = ((morgen.getDay() + 6) % 7) + 1;
  return l.liefertage.includes(tag) ? `Bestellschluss heute ${l.bestellschluss_stunde} Uhr für Lieferung morgen` : null;
}

/** Katalog durchsuchen: höchstens n Treffer, Wortanfänge zuerst. */
export function katalogTreffer(artikel: KatalogArtikel[], suche: string, n = 6): KatalogArtikel[] {
  const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const woerter = norm(suche).split(/\s+/).filter((w) => w.length >= 2);
  if (!woerter.length) return [];
  return artikel
    .map((a) => ({ a, t: norm(`${a.name} ${a.artikelnummer ?? ""}`) }))
    .filter(({ t }) => woerter.every((w) => t.includes(w)))
    .sort((x, y) => Number(!x.t.startsWith(woerter[0])) - Number(!y.t.startsWith(woerter[0])) || x.a.name.localeCompare(y.a.name, "de-CH"))
    .slice(0, n)
    .map(({ a }) => a);
}

// Abhaken beim Bestellen (Dominik 15.12.2026): Wer im Webshop bestellt, hakt jede Position ab, sobald sie im Warenkorb
// ist. Die Häkchen gelten nur auf diesem Gerät (localStorage), damit sie beim Wechsel in die Shop-App und zurück nicht
// verloren gehen. Erst «Bestellt» schreibt in die Datenbank.
const ABGEHAKT_SPEICHER = "gamma.bestellen.abgehakt";

export function abgehaktLesen(): Set<string> {
  try {
    const g = JSON.parse(window.localStorage.getItem(ABGEHAKT_SPEICHER) ?? "[]") as unknown;
    return new Set(Array.isArray(g) ? g.filter((x): x is string => typeof x === "string") : []);
  } catch {
    return new Set();
  }
}

export function abgehaktMerken(ids: Set<string>) {
  try {
    if (ids.size) window.localStorage.setItem(ABGEHAKT_SPEICHER, JSON.stringify([...ids]));
    else window.localStorage.removeItem(ABGEHAKT_SPEICHER);
  } catch {
    // Ohne Speicher gelten die Häkchen bis zum Neuladen.
  }
}

/** Nur Häkchen von Positionen, die noch offen auf der Liste stehen (bestellte oder entfernte fallen weg). */
export function abgehaktBereinigen(abgehakt: Set<string>, offen: Pick<Position, "id">[]): Set<string> {
  const ids = new Set(offen.map((p) => p.id));
  return new Set([...abgehakt].filter((id) => ids.has(id)));
}

/** Was «Bestellt» markiert: die abgehakten Positionen der Gruppe, oder alle, wenn keine abgehakt ist. */
export function zuBestellen(positionen: Position[], abgehakt: Set<string>): { positionen: Position[]; nurAbgehakt: boolean } {
  const haken = positionen.filter((p) => abgehakt.has(p.id));
  return haken.length ? { positionen: haken, nurAbgehakt: true } : { positionen, nurAbgehakt: false };
}
