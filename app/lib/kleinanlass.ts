// Küchenpass «Kleinanlässe»: Produktion pro Anlass statt in Wellen (Migration kleinanlaesse, Spezifikation
// docs/spezifikation-kleinanlaesse.md). Mengen, Produktionstag und Haltbarkeit rechnet die Datenbank
// (View produktion_checkliste_anlass); hier wird nur gruppiert, gefiltert und Text gebildet.
import type { Database } from "./database.types";
import { formatDatum } from "./format";
import { imArchiv } from "./leitstand";
import type { PassFilter } from "./kueche";
import { suchen } from "./suche";

export type AnlassZeile = Database["public"]["Views"]["produktion_checkliste_anlass"]["Row"];
export type AnlassKopf = { id: string; ort: string | null; gaeste: number | null; bemerkung: string | null };
export type PassAnlass = {
  anlassId: string;
  nummer: string | null;
  name: string;
  datum: string | null;
  produktionAm: string | null;
  servicesOhneDatum: number;
  zeilen: AnlassZeile[];
};
/** Ansicht des Küchenpasses: Wellen der Saison, Kleinanlässe oder Lagerproduktion ohne Anlass. Bleibt pro Gerät gespeichert. */
export type PassAnsicht = "saison" | "anlaesse" | "lager";

export const anlassSchluessel = (anlassId: string, komponenteId: string) => `${anlassId}|${komponenteId}`;

/** Wie lange ein Anlass nach seinem Datum noch im Pass steht (Spezifikation: 2 Tage). */
export const NACHLAUF_TAGE = 2;

/** Tag im Format JJJJ-MM-TT plus n Tage (ohne Zeitzone, reine Kalenderrechnung). */
export function plusTage(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Heute in Zürich als JJJJ-MM-TT. */
export function heuteZuerich(jetzt = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Zurich", year: "numeric", month: "2-digit", day: "2-digit" }).format(jetzt);
}

/**
 * Kleinanlässe für den Pass: nach Produktionstag (ohne Datum zuletzt), Zeilen nach Kategorie und Name.
 * Durchgeführte und abgerechnete Anlässe (Archiv) fallen sofort weg (Dominik, 13.12.2026); die übrigen
 * NACHLAUF_TAGE nach dem Anlass. Anlässe ohne Datum bleiben stehen.
 * Bis dahin stehen sie hinter den kommenden, damit der Pass mit dem nächsten Anlass öffnet, nicht mit dem von gestern.
 */
export function passAnlaesse(zeilen: AnlassZeile[], heute: string): PassAnlass[] {
  const m = new Map<string, PassAnlass>();
  for (const z of zeilen) {
    if (!z.anlass_id || !z.komponente_id || imArchiv({ status: z.anlass_status ?? undefined })) continue;
    const a = m.get(z.anlass_id) ?? {
      anlassId: z.anlass_id,
      nummer: z.anlass_nummer,
      name: z.anlass ?? "[Anlass]",
      datum: z.anlass_datum,
      produktionAm: z.produktion_am,
      servicesOhneDatum: z.services_ohne_datum ?? 0,
      zeilen: [],
    };
    a.zeilen.push(z);
    m.set(z.anlass_id, a);
  }
  const grenze = plusTage(heute, -NACHLAUF_TAGE);
  return [...m.values()]
    .filter((a) => a.datum === null || a.datum >= grenze)
    .sort(
      (a, b) =>
        Number(a.datum !== null && a.datum < heute) - Number(b.datum !== null && b.datum < heute) ||
        (a.produktionAm ?? "9999").localeCompare(b.produktionAm ?? "9999") ||
        a.name.localeCompare(b.name, "de-CH"),
    )
    .map((a) => ({
      ...a,
      zeilen: a.zeilen.sort(
        (x, y) => (x.kategorie ?? "").localeCompare(y.kategorie ?? "", "de-CH") || (x.komponente ?? "").localeCompare(y.komponente ?? "", "de-CH"),
      ),
    }));
}

export function anlassErledigt(z: AnlassZeile, haken: Map<string, string | null>): boolean {
  const k = anlassSchluessel(z.anlass_id ?? "", z.komponente_id ?? "");
  return haken.has(k) ? haken.get(k) !== null : !!z.erledigt_am;
}

export function anlassStand(a: PassAnlass, haken: Map<string, string | null>): { erledigt: number; total: number } {
  return { erledigt: a.zeilen.filter((z) => anlassErledigt(z, haken)).length, total: a.zeilen.length };
}

export function anlassFiltern(zeilen: AnlassZeile[], haken: Map<string, string | null>, filter: PassFilter): AnlassZeile[] {
  if (filter === "alle") return zeilen;
  return zeilen.filter((z) => anlassErledigt(z, haken) === (filter === "erledigt"));
}

/** Suche im Pass «Kleinanlässe» nach Komponente oder Kategorie; mit Suchwort zählt der Filter nicht (offen und erledigt). */
export function anlassSuchen(zeilen: AnlassZeile[], haken: Map<string, string | null>, filter: PassFilter, suche: string): AnlassZeile[] {
  return suche.trim() ? suchen(zeilen, suche, (z) => [z.komponente, z.kategorie]) : anlassFiltern(zeilen, haken, filter);
}

/** Andere Kleinanlässe mit Treffern für die Suche. */
export function anlassTreffer(anlaesse: PassAnlass[], suche: string, ausser: string | null): { anlassId: string; name: string; treffer: number }[] {
  if (!suche.trim()) return [];
  return anlaesse.filter((a) => a.anlassId !== ausser).flatMap((a) => {
    const n = suchen(a.zeilen, suche, (z) => [z.komponente, z.kategorie]).length;
    return n ? [{ anlassId: a.anlassId, name: a.name, treffer: n }] : [];
  });
}

export function anlassNachKategorie(zeilen: AnlassZeile[]): { kategorie: string; zeilen: AnlassZeile[] }[] {
  const m = new Map<string, AnlassZeile[]>();
  for (const z of zeilen) {
    const k = z.kategorie ?? "[Kategorie]";
    m.set(k, [...(m.get(k) ?? []), z]);
  }
  return [...m.entries()].map(([kategorie, zeilen]) => ({ kategorie, zeilen }));
}

/** Kennzeichen der Zeile wie «ohne Welle» im Wellenplan: Zukauf, aus dem Lager, à la minute vor Ort, Systemzuteilung offen. */
export function artText(art: string | null): string | null {
  if (art === "zukauf") return "Zukauf";
  if (art === "lager") return "aus dem Lager";
  if (art === "vor_ort") return "à la minute vor Ort";
  if (art === "offen") return "Systemzuteilung offen";
  return null;
}

/** Woher eine Zeile kommt (Tabelle anlass_quelle): automatisch nach Lagerbestand oder von Hand übersteuert. */
export type QuelleWahl = "auto" | "lager" | "frisch";

export const QUELLE_OPTIONEN: { value: QuelleWahl; label: string }[] = [
  { value: "auto", label: "Automatisch (Lager prüfen)" },
  { value: "lager", label: "Aus dem Lager" },
  { value: "frisch", label: "Frisch produzieren" },
];

/** Wahl der Zeile für das Auswahlfeld; nur Zeilen, die die Datenbank auf Lager prüft, haben eine (sonst null). */
export function quelleWahl(z: Pick<AnlassZeile, "lager_herleitung" | "lager_wahl">): QuelleWahl | null {
  if (z.lager_herleitung == null) return null;
  return z.lager_wahl === "lager" || z.lager_wahl === "frisch" ? z.lager_wahl : "auto";
}

/** Wert für anlass_quelle.quelle: «automatisch» = leer. */
export function quelleWert(w: QuelleWahl): "lager" | "frisch" | null {
  return w === "auto" ? null : w;
}

/** Kurztext zur Lager-Anrechnung, z. B. «6.89 kg aus dem Lager, Rest produzieren»; nichts, wenn nicht angerechnet. */
export function lagerText(
  z: Pick<AnlassZeile, "lager_ergebnis" | "menge_aus_lager" | "menge_bedarf" | "einheit_total">,
  menge: (wert: number | null, einheit: string) => string,
): string | null {
  const e = z.einheit_total ?? "";
  if (z.lager_ergebnis === "teilweise") return `${menge(z.menge_aus_lager, e)} von ${menge(z.menge_bedarf, e)} aus dem Lager, Rest produzieren`;
  if (z.lager_ergebnis === "frisch") return "von Hand: frisch produzieren";
  return null;
}

/** «Haltbar bis» einer Zeile, wie die Datenbank es rechnet (ab Tag des Abhakens, sonst ab Produktionstag). */
export function anlassHaltbar(z: Pick<AnlassZeile, "haltbarkeit_tage" | "haltbar_bis" | "haltbar_grundlage" | "produziert_am">): string {
  if (z.haltbarkeit_tage == null) return "haltbar bis [Haltbarkeit]";
  if (!z.haltbar_bis) return "haltbar bis [Datum]";
  const bis = `haltbar bis ${formatDatum(z.haltbar_bis)}`;
  return z.haltbar_grundlage === "produziert" ? `produziert ${formatDatum(z.produziert_am ?? null)} · ${bis}` : bis;
}

/** Kopfzeile eines Anlasses: «Sa 05.12.2026 · Ort · 33 Gäste». */
export function anlassUnterzeile(a: PassAnlass, kopf: AnlassKopf | undefined): string {
  return [
    a.datum ? formatDatum(a.datum) : "Service ohne Datum",
    kopf?.ort || null,
    kopf?.gaeste != null ? `${kopf.gaeste} Gäste` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function ansichtLesen(text: string | null): PassAnsicht {
  return text === "anlaesse" || text === "lager" ? text : "saison";
}

/** Sprung zur Rezeptkarte mit Rückweg zu den Kleinanlässen. */
export function anlassRezeptHref(slug: string, anlassId?: string): string {
  return `/rezepte/?r=${encodeURIComponent(slug)}&von=kueche&ansicht=anlaesse${anlassId ? `&anlass=${encodeURIComponent(anlassId)}` : ""}`;
}

/** Braucht die Zeile noch die Systemzuteilung? Status offen, oder ok ohne Haltbarkeit (dann keine Etiketten). */
export function zuteilungFehlt(z: Pick<AnlassZeile, "art" | "haltbarkeit_tage">): boolean {
  return z.art === "offen" || (z.art === "ok" && z.haltbarkeit_tage == null);
}

/** Sprung in die Systemzuteilung dieser Komponente, gefiltert auf den Anlass, mit Rückweg (kueche oder produktion). */
export function zuteilungHref(komponenteId: string, anlassId: string, von: "kueche" | "produktion"): string {
  return `/systemzuteilung/?k=${encodeURIComponent(komponenteId)}&anlass=${encodeURIComponent(anlassId)}&von=${von}`;
}

/** Rückweg aus der Systemzuteilung zur Seite, von der man kam (nur bekannte Ziele). */
export function zuteilungZurueck(search: string): { href: string; label: string } | null {
  const p = new URLSearchParams(search);
  const anlass = p.get("anlass");
  const q = anlass ? `&anlass=${encodeURIComponent(anlass)}` : "";
  // Ohne Anlass kommt man aus dem Küchenpass «Saison» (Komponente ohne Welle).
  if (p.get("von") === "kueche") return { href: anlass ? `/kueche/?ansicht=anlaesse${q}` : "/kueche/?ansicht=saison", label: "Zurück zum Küchenpass" };
  if (p.get("von") === "produktion") return { href: `/produktion/?ansicht=anlaesse${q}`, label: "Zurück zur Produktionsliste" };
  return null;
}
