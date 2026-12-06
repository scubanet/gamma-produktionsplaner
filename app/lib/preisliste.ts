// Preisliste (Einkauf › Preisliste): Artikel mit Lieferant und aktuellem Preis aus der View preisliste.
// Eine Preisänderung ist eine neue Zeile in artikel_preis («gültig ab»); die Datenbank übernimmt den jüngsten Preis
// in preis_artikel (Trigger aktuell_uebernehmen). Der alte Preis bleibt als Verlauf stehen.
import type { Database } from "./database.types";
import { fehlerText as allgemeinerText } from "./fehler";
import { formatDatum, formatZahl } from "./format";

type T = Database["public"]["Tables"];
export type PreisZeile = Database["public"]["Views"]["preisliste"]["Row"];

/** Filter «Lieferant»: leer = alle, OHNE = Artikel ohne Lieferant, sonst lieferant_id. */
export const OHNE = "ohne";
export type Filter = { suche: string; lieferant: string; inaktive: boolean };

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Suche in Name, Artikelnummer und Lieferant; jedes Wort muss vorkommen. Sortiert nach Name. */
export function filtern(zeilen: PreisZeile[], f: Filter): PreisZeile[] {
  const woerter = norm(f.suche).split(/\s+/).filter(Boolean);
  return zeilen
    .filter((z) => f.inaktive || z.aktiv !== false)
    .filter((z) => (f.lieferant === "" ? true : f.lieferant === OHNE ? !z.lieferant_id : z.lieferant_id === f.lieferant))
    .filter((z) => {
      if (!woerter.length) return true;
      const t = norm(`${z.name ?? ""} ${z.artikelnummer ?? ""} ${z.lieferant ?? ""}`);
      return woerter.every((w) => t.includes(w));
    })
    .sort((a, b) => (a.name ?? "").localeCompare(b.name ?? "", "de-CH"));
}

/** «CHF 12.50 / kg»; ohne Preis [Preis]. */
export function preisText(preis: number | null, einheit: string | null): string {
  if (preis === null) return "[Preis]";
  return `CHF ${formatZahl(preis, 2)}${einheit ? ` / ${einheit}` : ""}`;
}

/** Herleitung des Preises: «gültig ab 06.12.2026 · Bianchi Bestellliste · vorher CHF 11.80 (+5.9 %)». */
export function herkunftText(z: Pick<PreisZeile, "gueltig_ab" | "quelle" | "vorher_preis" | "preis_pro_einheit">): string {
  const teile: string[] = [];
  if (z.gueltig_ab) teile.push(`gültig ab ${formatDatum(z.gueltig_ab)}`);
  if (z.quelle) teile.push(z.quelle);
  if (z.vorher_preis !== null && z.preis_pro_einheit !== null) {
    const d = z.vorher_preis ? ((z.preis_pro_einheit - z.vorher_preis) / z.vorher_preis) * 100 : null;
    const pct = d === null ? "" : ` (${d > 0 ? "+" : d < 0 ? "−" : "±"}${formatZahl(Math.abs(d), 1)} %)`;
    teile.push(`vorher CHF ${formatZahl(z.vorher_preis, 2)}${pct}`);
  }
  return teile.join(" · ");
}

/** Betrag mit Komma oder Punkt, auch «CHF 12.50» oder «12.–». Leer = null, ungültig = undefined. */
export function preisLesen(s: string): number | null | undefined {
  const t = s.trim().replace(/^chf\s*/i, "").replace(/[’'\s]/g, "").replace(/\.[–-]$/, "").replace(",", ".");
  if (t === "") return null;
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return undefined;
  const n = Number(t);
  return n > 0 ? n : undefined;
}

export type ArtikelForm = {
  id: string | null; name: string; artikelnummer: string; einheit: string; lieferantId: string; aktiv: boolean;
  preis: string; gueltigAb: string; quelle: string;
  /** Preis und Datum beim Öffnen: nur wenn sich etwas ändert, gibt es einen neuen Eintrag im Verlauf. */
  bisherPreis: number | null; bisherGueltigAb: string | null;
};

export function formAus(z: PreisZeile | null, heute: string): ArtikelForm {
  return {
    id: z?.id ?? null, name: z?.name ?? "", artikelnummer: z?.artikelnummer ?? "", einheit: z?.einheit ?? "kg",
    lieferantId: z?.lieferant_id ?? "", aktiv: z?.aktiv ?? true,
    preis: z?.preis_pro_einheit != null ? z.preis_pro_einheit.toFixed(2) : "", gueltigAb: heute, quelle: "",
    bisherPreis: z?.preis_pro_einheit ?? null, bisherGueltigAb: z?.gueltig_ab ?? null,
  };
}

const leer = (s: string) => (s.trim() === "" ? null : s.trim());

export type Speichern = {
  artikel: T["artikel"]["Insert"];
  /** Neuer Eintrag im Preisverlauf; null, wenn der Preis gleich bleibt oder leer ist. */
  preis: Omit<T["artikel_preis"]["Insert"], "artikel_id"> | null;
};

/**
 * Prüft das Formular. Ein neuer Preis braucht ein Datum, das nicht in der Zukunft liegt (der jüngste Preis gilt
 * sofort für alle Kalkulationen). Am selben Tag nochmals gespeichert, korrigiert er den Eintrag dieses Tages.
 */
export function speichernDaten(f: ArtikelForm, heute: string): { daten: Speichern } | { fehler: string } {
  const name = f.name.trim();
  if (!name) return { fehler: "Bezeichnung des Artikels eingeben." };
  const einheit = leer(f.einheit);
  if (!einheit) return { fehler: "Einheit eingeben, z.B. kg, l, Stk oder Schale." };
  const preis = preisLesen(f.preis);
  if (preis === undefined) return { fehler: "Preis als Betrag in Franken eingeben, z.B. 12.50." };
  if (preis === null && f.bisherPreis !== null) return { fehler: "Ein bestehender Preis lässt sich nicht leeren. Neuen Preis eingeben." };
  const neu = preis !== null && preis !== f.bisherPreis;
  if (neu) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.gueltigAb)) return { fehler: "Datum «gültig ab» wählen." };
    if (f.gueltigAb > heute) return { fehler: "«Gültig ab» darf nicht in der Zukunft liegen. Den neuen Preis am Stichtag eintragen." };
    if (f.bisherGueltigAb && f.gueltigAb < f.bisherGueltigAb) {
      return { fehler: `«Gültig ab» liegt vor dem aktuellen Preis (${formatDatum(f.bisherGueltigAb)}). Ein neuer Preis braucht ein späteres Datum.` };
    }
  }
  return {
    daten: {
      artikel: {
        name, einheit, artikelnummer: leer(f.artikelnummer), lieferant_id: f.lieferantId || null, aktiv: f.aktiv,
        // Wie beim Import der Preisliste: kg und l rechnen mit 1000 g pro Einheit.
        ...(f.id ? {} : { gebinde_g: einheit === "kg" || einheit === "l" ? 1000 : null }),
      },
      preis: neu && preis !== null ? { gueltig_ab: f.gueltigAb, preis_pro_einheit: preis, quelle: leer(f.quelle) ?? "von Hand" } : null,
    },
  };
}

/** Heutiges Datum in Zürich als JJJJ-MM-TT. */
export const heuteZuerich = (jetzt = new Date()): string => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Zurich" }).format(jetzt);

export function fehlerText(e: { message: string; code?: string }): string {
  if (e.code === "23505" && /artikel_name_einheit_uq/.test(e.message)) return "Einen Artikel mit dieser Bezeichnung und Einheit gibt es schon.";
  return allgemeinerText(e);
}
