// Küchenpass «Alle»: Saison (Wellen), Kleinanlässe und Lagerproduktion in einer Liste nach Kategorie,
// dazu ein Filter nach Anlass (Wunsch Dominik 14.12.2026: «am Anfang alles sehen, dann Filter nach den einzelnen Anlässen»).
// Mengen, Haltbarkeit und Stand rechnet die Datenbank; hier wird nur zusammengeführt, gefiltert und Text gebildet.
import { schluessel, type Aufgabe } from "./checkliste";
import { formatDatum } from "./format";
import { passWelleText, type PassFilter, type PassZeile } from "./kueche";
import type { PassAnlass, AnlassZeile } from "./kleinanlass";
import type { LagerZeile } from "./lagerproduktion";
import { suchen } from "./suche";

/** Was der Küchenpass zeigt: alles, die Saison (Wellen), einen Kleinanlass oder die Lagerproduktion. */
export type PassWahl = "alle" | "saison" | "lager" | `anlass:${string}`;

/** Wie lange abgehakte Lagerproduktion ohne Suche sichtbar bleibt (wie im Küchenpass «Lager»). */
export const LAGER_ERLEDIGT_TAGE = 14;

type Basis = {
  /** Schlüssel für das Häkchen auf dem Gerät. */
  key: string;
  /** Eindeutiger Schlüssel der Zeile (eine Komponente kann bei einem Anlass in zwei Einheiten stehen). */
  zeile: string;
  komponenteId: string;
  komponente: string;
  kategorie: string;
  /** Abgehakt laut Datenbank. */
  erledigtAm: string | null;
};
export type AlleZeile =
  | (Basis & { quelle: "saison"; z: PassZeile })
  | (Basis & { quelle: "anlass"; anlassId: string; anlass: string; z: AnlassZeile })
  | (Basis & { quelle: "lager"; z: LagerZeile });

/** Adresse → Wahl. Ohne Angabe (oder «Kleinanlässe» ohne Anlass) zeigt der Pass alles. */
export function wahlAusAdresse(search: string): PassWahl {
  const p = new URLSearchParams(search);
  if (p.get("welle")) return "saison";
  const ansicht = p.get("ansicht");
  if (ansicht === "saison" || ansicht === "lager") return ansicht;
  const anlass = p.get("anlass");
  if (ansicht === "anlaesse" && anlass) return `anlass:${anlass}`;
  return "alle";
}

/** Wahl → Adresse (für den Rückweg und zum Teilen). */
export function wahlAdresse(w: PassWahl): string {
  if (w === "alle") return "/kueche/";
  if (w === "saison" || w === "lager") return `/kueche/?ansicht=${w}`;
  return `/kueche/?ansicht=anlaesse&anlass=${encodeURIComponent(wahlAnlass(w) ?? "")}`;
}

export function wahlAnlass(w: PassWahl): string | null {
  return w.startsWith("anlass:") ? w.slice("anlass:".length) : null;
}

/**
 * Alle Zeilen in einer Liste: nach Kategorie, Name, dann Saison vor Kleinanlässen (nach Datum) vor Lager.
 * Saison-Zeilen sind erledigt laut Checkliste (aufgaben), Kleinanlässe und Lager laut ihrer View.
 */
export function alleZeilen(saison: PassZeile[], aufgaben: Map<string, Aufgabe>, anlaesse: PassAnlass[], lager: LagerZeile[]): AlleZeile[] {
  const zeilen: AlleZeile[] = [];
  for (const z of saison) {
    const k = schluessel(z.komponenteId, z.nr);
    zeilen.push({ quelle: "saison", key: `s|${k}`, zeile: `s|${k}`, komponenteId: z.komponenteId, komponente: z.komponente, kategorie: z.kategorie, erledigtAm: aufgaben.get(k)?.erledigt_am ?? null, z });
  }
  for (const a of anlaesse)
    for (const z of a.zeilen) {
      if (!z.komponente_id) continue;
      const k = `a|${a.anlassId}|${z.komponente_id}`;
      zeilen.push({
        quelle: "anlass",
        key: k,
        zeile: `${k}|${z.einheit_total ?? ""}`,
        komponenteId: z.komponente_id,
        komponente: z.komponente ?? "[Komponente]",
        kategorie: z.kategorie ?? "[Kategorie]",
        erledigtAm: z.erledigt_am,
        anlassId: a.anlassId,
        anlass: a.name,
        z,
      });
    }
  for (const z of lager) {
    if (!z.id || !z.komponente_id) continue;
    zeilen.push({ quelle: "lager", key: `l|${z.id}`, zeile: `l|${z.id}`, komponenteId: z.komponente_id, komponente: z.komponente ?? "[Produkt]", kategorie: z.kategorie ?? "[Kategorie]", erledigtAm: z.erledigt_am, z });
  }
  const rang = { saison: 0, anlass: 1, lager: 2 } as const;
  const datum = (z: AlleZeile) => (z.quelle === "anlass" ? (z.z.anlass_datum ?? "9999") : z.quelle === "lager" ? (z.z.tag ?? "9999") : "");
  return zeilen.sort(
    (a, b) =>
      a.kategorie.localeCompare(b.kategorie, "de-CH") ||
      a.komponente.localeCompare(b.komponente, "de-CH") ||
      rang[a.quelle] - rang[b.quelle] ||
      datum(a).localeCompare(datum(b)) ||
      (a.quelle === "saison" && b.quelle === "saison" ? (a.z.nr || 999) - (b.z.nr || 999) : 0),
  );
}

/** Erledigt nach dem Häkchen auf dem Gerät, sonst nach der Datenbank. */
export function alleErledigt(z: AlleZeile, haken: Map<string, string | null>): boolean {
  return haken.has(z.key) ? haken.get(z.key) !== null : !!z.erledigtAm;
}

/** Abgehakte Lagerproduktion, die älter ist als LAGER_ERLEDIGT_TAGE: nur über die Suche (wie im Pass «Lager»). */
function lagerAlt(z: AlleZeile, haken: Map<string, string | null>, heute: string): boolean {
  if (z.quelle !== "lager" || !alleErledigt(z, haken)) return false;
  return (z.z.produziert_am ?? z.z.tag ?? "") < plusTage(heute, -LAGER_ERLEDIGT_TAGE);
}

/**
 * Suche über alles (Komponente, Kategorie, Anlass): mit Suchwort zählt der Filter nicht, gefunden wird offen und erledigt.
 * Sonst «Noch offen / Erledigt / Alle»; ältere abgehakte Lagerproduktion nur über die Suche.
 */
export function alleSuchen(zeilen: AlleZeile[], haken: Map<string, string | null>, filter: PassFilter, suche: string, heute: string): AlleZeile[] {
  if (suche.trim()) return suchen(zeilen, suche, (z) => [z.komponente, z.kategorie, z.quelle === "anlass" ? z.anlass : z.quelle === "lager" ? "Lager" : "Saison"]);
  return zeilen.filter((z) => {
    const fertig = alleErledigt(z, haken);
    if (filter === "offen") return !fertig;
    if (lagerAlt(z, haken, heute)) return false;
    return filter === "alle" || fertig;
  });
}

/** Zeilen nach Kategorie, in der Reihenfolge der Zeilen. */
export function alleNachKategorie(zeilen: AlleZeile[]): { kategorie: string; zeilen: AlleZeile[] }[] {
  const m = new Map<string, AlleZeile[]>();
  for (const z of zeilen) m.set(z.kategorie, [...(m.get(z.kategorie) ?? []), z]);
  return [...m.entries()].map(([kategorie, zeilen]) => ({ kategorie, zeilen }));
}

/** Woher die Zeile kommt: Name (hervorgehoben) und eine kurze Angabe dazu. */
export function alleHerkunft(z: AlleZeile, saisonName: string): { name: string; text: string } {
  if (z.quelle === "saison") return { name: saisonName, text: `Saison · ${passWelleText(z.z)}` };
  if (z.quelle === "anlass") return { name: z.anlass, text: `Kleinanlass · ${z.z.anlass_datum ? formatDatum(z.z.anlass_datum) : "ohne Datum"}` };
  return { name: "Lager", text: "ohne Anlass" };
}

/** Filter oben: Alle, die Saison, jeder Kleinanlass (in der Reihenfolge des Passes) und Lager, je mit der Zahl offener Zeilen. */
export function wahlOptionen(saisonName: string | null, anlaesse: PassAnlass[], zeilen: AlleZeile[], haken: Map<string, string | null>): { value: PassWahl; label: string }[] {
  const offen = (f: (z: AlleZeile) => boolean) => zeilen.filter((z) => f(z) && !alleErledigt(z, haken)).length;
  const zahl = (n: number) => String(n);
  return [
    { value: "alle", label: `Alle · ${zahl(offen(() => true))} offen` },
    ...(saisonName ? [{ value: "saison" as const, label: `${saisonName} (Wellen) · ${zahl(offen((z) => z.quelle === "saison"))}` }] : []),
    ...anlaesse.map((a) => ({ value: `anlass:${a.anlassId}` as const, label: `${a.name} · ${zahl(offen((z) => z.quelle === "anlass" && z.anlassId === a.anlassId))}` })),
    { value: "lager", label: `Lager · ${zahl(offen((z) => z.quelle === "lager"))}` },
  ];
}

/** Sprung zur Rezeptkarte mit Rückweg in den Küchenpass «Alle». */
export function alleRezeptHref(slug: string): string {
  return `/rezepte/?r=${encodeURIComponent(slug)}&von=kueche&ansicht=alle`;
}

function plusTage(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
