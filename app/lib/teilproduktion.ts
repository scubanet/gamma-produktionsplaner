// Teilproduktion: mehrere Teilmengen pro Zeile der Checkliste (Welle + Komponente oder Kleinanlass + Komponente).
// Bedarf, Summe, Rest, Prozent und Herleitung rechnet die Datenbank (View teilproduktion_stand, Migration 20261201170000);
// hier wird nur nachgeschlagen, die Eingabe geprüft und die Breite des Balkens begrenzt.
import type { Database } from "./database.types";
import { formatDatum, formatMenge } from "./format";

export type TeilStand = Database["public"]["Views"]["teilproduktion_stand"]["Row"];
export type TeilKomponente = Database["public"]["Views"]["teilproduktion_komponente"]["Row"];
export type TeilVorschlag = Database["public"]["Views"]["etikett_vorschlag_teil"]["Row"];
export type Teil = Pick<Database["public"]["Tables"]["teilproduktion"]["Row"], "id" | "menge" | "einheit" | "produziert_am" | "erstellt_am" | "bemerkung">;

/** Woher eine Zeile kommt: eine Welle der Saison oder ein Kleinanlass (wie im Etiketten-Dialog). */
export type TeilHerkunft = { art: "welle"; saisonId: string; welle: number } | { art: "anlass"; anlassId: string; anlass: string };

/** Schlüssel einer Zeile: Welle «w|Saison|Welle|Komponente», Kleinanlass «a|Anlass|Komponente». */
export function teilSchluessel(h: TeilHerkunft, komponenteId: string): string {
  return h.art === "welle" ? `w|${h.saisonId}|${h.welle}|${komponenteId}` : `a|${h.anlassId}|${komponenteId}`;
}

/** Stand-Zeilen als Nachschlagetabelle nach teilSchluessel. Eine Zeile pro Herkunft, Komponente und Einheit: die erste Einheit gilt. */
export function standNach(zeilen: TeilStand[]): Map<string, TeilStand> {
  const m = new Map<string, TeilStand>();
  for (const z of zeilen) {
    if (!z.komponente_id) continue;
    const h: TeilHerkunft | null = z.anlass_id
      ? { art: "anlass", anlassId: z.anlass_id, anlass: z.herkunft ?? "" }
      : z.saison_id && z.welle_nr !== null
        ? { art: "welle", saisonId: z.saison_id, welle: z.welle_nr }
        : null;
    if (!h) continue;
    const k = teilSchluessel(h, z.komponente_id);
    if (!m.has(k)) m.set(k, z);
  }
  return m;
}

/** Breite des Balkens in Prozent: der Wert der Datenbank, auf 0–100 begrenzt (mehr als Bedarf füllt den Balken). */
export function balkenBreite(s: Pick<TeilStand, "prozent"> | undefined): number {
  return Math.max(0, Math.min(100, s?.prozent ?? 0));
}

/** Kurzer Stand für den Küchenpass: «40 von 99 kg produziert, Rest 59 kg» (Text der Datenbank) oder ein Platzhalter. */
export function standKurz(s: Pick<TeilStand, "stand_text"> | undefined): string | null {
  return s?.stand_text ?? null;
}

/**
 * Vorbelegung «damit fertig»: angekreuzt, wenn die neue Teilmenge den Rest deckt. Nur ein Vorschlag fürs Formular;
 * abgehakt wird erst, was die Person bestätigt.
 */
export function fertigVorschlag(rest: number | null | undefined, menge: number | null): boolean {
  return rest != null && menge !== null && menge >= rest;
}

/** Menge aus der Eingabe: Zahl über 0 mit Punkt oder Komma, höchstens 3 Nachkommastellen. */
export function teilMenge(text: string): number | { fehler: string } {
  const t = text.trim().replace(",", ".");
  if (!/^\d+(\.\d{1,3})?$/.test(t) || Number(t) <= 0) return { fehler: "Menge: eine Zahl über 0 mit höchstens 3 Nachkommastellen." };
  return Number(t);
}

/** Argumente für teilproduktion_erfassen (Welle: Saison und Welle, Kleinanlass: Anlass). */
export function erfassenArgumente(h: TeilHerkunft, komponenteId: string, menge: number, einheit: string, produziertAm: string, heute: string, fertig: boolean) {
  return {
    p_komponente: komponenteId,
    p_menge: menge,
    p_einheit: einheit,
    ...(h.art === "welle" ? { p_saison: h.saisonId, p_welle: h.welle } : { p_anlass: h.anlassId }),
    ...(produziertAm && produziertAm !== heute ? { p_produziert_am: produziertAm } : {}),
    p_fertig: fertig,
  };
}

/** Eine Zeile der Liste im Dialog: «01.12.2026 · 40 kg · 16 Beutel etikettiert». */
export function teilZeile(t: Pick<Teil, "produziert_am" | "menge" | "einheit">, beutel: number): string {
  const etikett = beutel ? `${beutel} Beutel etikettiert` : "noch keine Etiketten";
  return `${formatDatum(t.produziert_am)} · ${formatMenge(t.menge, t.einheit)} · ${etikett}`;
}

/** Bezeichnung der Teilmenge im Etiketten-Dialog: «Welle 1 · Teilmenge vom 01.12.2026». */
export function teilLabel(h: TeilHerkunft, produziertAm: string): string {
  return `${h.art === "welle" ? `Welle ${h.welle}` : h.anlass} · Teilmenge vom ${formatDatum(produziertAm)}`;
}

/** Sprung in den Küchenpass zur Zeile: Welle der Saison oder Kleinanlass. */
export function teilHref(s: Pick<TeilStand, "anlass_id" | "welle_nr">): string {
  if (s.anlass_id) return `/kueche/?ansicht=anlaesse&anlass=${encodeURIComponent(s.anlass_id)}`;
  return s.welle_nr ? `/kueche/?welle=${s.welle_nr}` : "/kueche/";
}
