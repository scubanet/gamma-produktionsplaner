// Lagerproduktion ohne Anlass (Migration 20261211075106): Produkt, Menge und Produktionstag, abhaken und Beutel-Etiketten.
// Haltbarkeit, Beutel und Herleitung rechnet die Datenbank (View lagerproduktion_liste); hier wird nur geprüft, gefiltert
// und Text gebildet.
import type { Database } from "./database.types";
import { formatDatum } from "./format";
import type { PassFilter } from "./kueche";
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
  if (!ISO.test(f.tag)) return { fehler: "Produktionstag fehlt." };
  const bemerkung = f.bemerkung.trim();
  if (bemerkung.length > 200) return { fehler: "Bemerkung: höchstens 200 Zeichen." };
  return { komponente_id: f.komponente, menge: Number(t), einheit: f.einheit, tag: f.tag, bemerkung: bemerkung || null };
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
