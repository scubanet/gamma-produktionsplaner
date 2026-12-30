// Lagerproduktion ohne Anlass (Migration 20261211075106): Produkt, Menge und Produktionstag, abhaken und Beutel-Etiketten.
// Haltbarkeit, Beutel und Herleitung rechnet die Datenbank (View lagerproduktion_liste); hier wird nur geprüft, gefiltert
// und Text gebildet.
import type { Database } from "./database.types";
import { formatDatum, formatMengeLesbar } from "./format";
import type { PassFilter } from "./kueche";
import { gleicherName, komponentenTreffer, passung, type KomponenteEintrag } from "./komponenten-abgleich";
import { suchen } from "./suche";

export type LagerZeile = Database["public"]["Views"]["lagerproduktion_liste"]["Row"];
export type LagerFormular = { komponente: string; menge: string; einheit: string; tag: string; bemerkung: string };
export type LagerNeu = { komponente_id: string; menge: number; einheit: string; tag: string; bemerkung: string | null };

export const LAGER_EINHEITEN = ["kg", "l", "Stk"] as const;
const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** Prüft «Ans Lager produzieren»; die Datenbank prüft dieselben Regeln nochmals. Ein Tag in der Vergangenheit ist erlaubt (nachtragen). */
export function lagerEingabe(f: LagerFormular): LagerNeu | { fehler: string } {
  if (!f.komponente) return { fehler: "Bitte ein Produkt wählen." };
  const t = f.menge.trim().replace(",", ".");
  if (!/^\d+(\.\d{1,3})?$/.test(t) || Number(t) <= 0) return { fehler: "Menge: eine Zahl über 0 mit höchstens 3 Stellen nach dem Komma." };
  if (!(LAGER_EINHEITEN as readonly string[]).includes(f.einheit)) return { fehler: "Einheit: kg, l oder Stk." };
  if (f.einheit === "Stk" && !Number.isInteger(Number(t))) return { fehler: "Menge: bei Stück eine ganze Zahl." };
  if (!ISO.test(f.tag)) return { fehler: "Produktionstag fehlt." };
  const bemerkung = f.bemerkung.trim();
  if (bemerkung.length > 200) return { fehler: "Bemerkung: höchstens 200 Zeichen." };
  return { komponente_id: f.komponente, menge: Number(t), einheit: f.einheit, tag: f.tag, bemerkung: bemerkung || null };
}

/** Ein Produkt, das es noch nicht gibt, gleich mit einplanen: Name und Kategorie statt eines gewählten Produkts. */
export function lagerNeuesProdukt(name: string, kategorie: string, f: LagerFormular): (Omit<LagerNeu, "komponente_id"> & { name: string; kategorie: string }) | { fehler: string } {
  const n = name.trim().replace(/\s+/g, " ");
  if (n.length < 3) return { fehler: "Name des neuen Produkts: mindestens 3 Zeichen." };
  if (!kategorie) return { fehler: "Bitte die Kategorie des neuen Produkts wählen." };
  const a = lagerEingabe({ ...f, komponente: "neu" });
  if ("fehler" in a) return a;
  return { name: n, kategorie, menge: a.menge, einheit: a.einheit, tag: a.tag, bemerkung: a.bemerkung };
}

export type LagerProdukt = KomponenteEintrag & { produkt: { nr: number } | null };
export const produktCode = (nr: number | null | undefined) => (nr == null ? "[Produkt]" : `P${String(nr).padStart(4, "0")}`);

/** In der Küche dasselbe: «Gemüsebrühe», «Gemüsebouillon» und «Gemüsefond» (Dominik 25.12.2026). */
const FOND = /(brühe|bruehe|bouillon|fond)(?![\p{L}])/iu;
const schreibweisen = (text: string) => (FOND.test(text) ? [text, ...["fond", "bouillon", "brühe"].map((w) => text.replace(FOND, w))] : [text]);

/**
 * Bestehende Produkte zuerst (Regel Dominik 25.12.2026): Treffer mit allen Wörtern der Suche, danach ähnlich geschriebene
 * («Gemüsebrühe» findet «Gemüsefond»). Die beste Übereinstimmung mit dem Namen steht oben.
 */
export function produktSuchen<T extends LagerProdukt>(liste: T[], text: string, max = 8): T[] {
  if (!text.trim()) return [];
  const formen = schreibweisen(text.trim());
  const woertlich = suchen(liste, text, (k) => [k.name, k.kategorie, produktCode(k.produkt?.nr)]);
  const aehnlich = formen.flatMap((t) => komponentenTreffer(t, liste, max));
  const punkte = (k: T) => Math.max(...formen.map((t) => passung(t, k.name)));
  return [...new Map([...woertlich, ...aehnlich.map((t) => liste.find((k) => k.id === t.id)!)].map((k) => [k.id, k])).values()]
    .map((k) => ({ k, p: punkte(k) }))
    .sort((a, b) => b.p - a.p || a.k.name.length - b.k.name.length || a.k.name.localeCompare(b.k.name, "de-CH"))
    .slice(0, max)
    .map((x) => x.k);
}

/** «Neu anlegen» nur, wenn es kein Produkt mit genau diesem Namen gibt. */
export const neuMoeglich = (liste: KomponenteEintrag[], text: string) => text.trim().length >= 3 && !gleicherName(text, liste);

/** Hinweis gegen doppeltes Einplanen: was von diesem Produkt schon offen ist. */
export function schonEingeplant(offene: { menge: number; einheit: string; tag: string }[]): string | null {
  return offene.length ? `Schon eingeplant und offen: ${offene.map((o) => `${formatMengeLesbar(o.menge, o.einheit)} am ${formatDatum(o.tag)}`).join(", ")}.` : null;
}

/** Erledigt nach dem Häkchen auf dem Gerät, sonst nach der Datenbank. */
export function lagerErledigt(z: LagerZeile, haken: Map<string, string | null>): boolean {
  return z.id && haken.has(z.id) ? haken.get(z.id) !== null : !!z.erledigt_am;
}

/**
 * Liste für den Küchenpass: offen nach Produktionstag (älteste zuerst, nie «überfällig»), erledigt nach Produktionstag
 * (jüngste zuerst). Erledigte erscheinen nur, wenn sie höchstens `tage` Tage zurückliegen; die Suche findet alle.
 */
export function lagerListe(zeilen: LagerZeile[], haken: Map<string, string | null>, filter: PassFilter, suche: string, heute: string, tage = 14): LagerZeile[] {
  const grenze = plusTage(heute, -tage);
  const s = suche.trim();
  const gefiltert = s
    ? suchen(zeilen, s, (z) => [z.komponente, z.kategorie, z.produkt_code, z.bemerkung])
    : zeilen.filter((z) => {
        const fertig = lagerErledigt(z, haken);
        if (filter === "offen") return !fertig;
        const jung = (z.produziert_am ?? z.tag ?? "") >= grenze;
        return filter === "erledigt" ? fertig && jung : !fertig || jung;
      });
  return [...gefiltert].sort((a, b) => {
    const fa = lagerErledigt(a, haken);
    const fb = lagerErledigt(b, haken);
    if (fa !== fb) return Number(fa) - Number(fb);
    const ta = (fa ? a.produziert_am : a.tag) ?? "";
    const tb = (fb ? b.produziert_am : b.tag) ?? "";
    return (fa ? tb.localeCompare(ta) : ta.localeCompare(tb)) || (a.komponente ?? "").localeCompare(b.komponente ?? "", "de-CH");
  });
}

/** Zweite Zeile: geplanter Tag oder Produktionstag, Kürzel, Beutel im Lager. */
export function lagerUnterzeile(z: LagerZeile, fertig: boolean): string {
  const teile = [
    fertig ? `produziert ${z.produziert_am ? formatDatum(z.produziert_am) : "heute"}${z.kuerzel ? ` (${z.kuerzel})` : ""}` : `geplant ${formatDatum(z.tag)}`,
    z.beutel ? `${z.beutel_im_lager ?? 0} von ${z.beutel} ${z.beutel === 1 ? "Beutel" : "Beuteln"} im Lager` : fertig ? "noch keine Etiketten" : null,
  ];
  return teile.filter(Boolean).join(" · ");
}

/** «haltbar bis» wie im Pass; ohne Haltbarkeit in der Systemzuteilung ein Platzhalter. */
export function lagerHaltbar(z: LagerZeile): string {
  return z.haltbar_bis ? `haltbar bis ${formatDatum(z.haltbar_bis)}` : "haltbar bis [Systemzuteilung]";
}

/** Id einer Lagerproduktion aus dem Schlüssel der Tagesliste («lagerproduktion|<id>»). */
export function lagerIdAusSchluessel(schluessel: string): string | null {
  const [art, id] = schluessel.split("|");
  return art === "lagerproduktion" && id ? id : null;
}

function plusTage(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
