// Einplanen geht immer ans Lager (Wunsch Dominik 23.12.2026): die Zeile einer Welle oder eines Anlasses sagt nur, was
// gebraucht wird; geplant wird eine Lagerproduktion. Wie viel, rechnet die Datenbank (Funktion einplanen_vorschlag):
// was dem Bedarf nach Lager und schon geplanter Lagerproduktion noch fehlt, erstes Event zuerst.
import type { Database } from "./database.types";
import { formatDatum, formatMengeLesbar } from "./format";
import { lagerEingabe, type LagerNeu } from "./lagerproduktion";
import type { Termin } from "./termin";
import type { TeilHerkunft } from "./teilproduktion";

export type EinplanenVorschlag = {
  menge: number;
  menge_fehlt: number | null;
  einheit: string;
  /** «lager» = schon aus dem Lager gedeckt, «eingeplant» = durch offene Lagerproduktion gedeckt. */
  deckung: string | null;
  eingeplant_am: string | null;
  /** Alter Termin direkt auf diese Zeile (vor dem 23.12.2026 oder ohne rechenbare Menge). */
  eigener_termin: boolean | null;
  herleitung: string | null;
};

/** Argumente der Funktion einplanen_vorschlag für eine Zeile. */
export function vorschlagArgs(h: TeilHerkunft, komponenteId: string): Database["public"]["Functions"]["einplanen_vorschlag"]["Args"] {
  return h.art === "welle" ? { p_komponente: komponenteId, p_saison: h.saisonId, p_welle: h.welle } : { p_komponente: komponenteId, p_anlass: h.anlassId };
}

/** Vorgabe im Feld «Menge»: der Vorschlag der Datenbank; nichts mehr nötig = leer. */
export function vorschlagMenge(v: Pick<EinplanenVorschlag, "menge">): string {
  const n = Number(v.menge);
  return n > 0 ? String(n) : "";
}

/** Prüft die Eingabe und baut die Lagerproduktion. Die Menge ist Pflicht; geplant wird nicht in die Vergangenheit. */
export function lagerZeileEinplanen(
  komponenteId: string,
  einheit: string,
  eingabe: { tag: string; menge: string; bemerkung: string },
  heute: string,
): LagerNeu | { fehler: string } {
  if (eingabe.tag && eingabe.tag < heute) return { fehler: "Der Tag liegt in der Vergangenheit." };
  return lagerEingabe({ komponente: komponenteId, menge: eingabe.menge, einheit, tag: eingabe.tag, bemerkung: eingabe.bemerkung });
}

/** Ein Eintrag der Liste «Eingeplant»: offene Lagerproduktion des Produkts oder ein alter Termin der Zeile. */
export type Eingeplant = Pick<Termin, "id" | "tag" | "menge" | "einheit" | "bemerkung" | "erledigt_am"> & { art: "termin" | "lager" };

/** Termine der Zeile und Lagerproduktionen des Produkts in einer Liste nach Tag. */
export function eingeplantListe(termine: Omit<Eingeplant, "art">[], lager: Omit<Eingeplant, "art">[]): Eingeplant[] {
  return [...termine.map((t) => ({ ...t, art: "termin" as const })), ...lager.map((l) => ({ ...l, art: "lager" as const }))].sort((a, b) => a.tag.localeCompare(b.tag));
}

/** Kurzer Stand für den Küchenpass; null = noch zu produzieren, nichts anzeigen. */
export function deckungText(z: { deckung: string | null; eingeplant_am: string | null } | undefined): string | null {
  if (z?.deckung === "lager") return "aus dem Lager gedeckt";
  if (z?.deckung === "eingeplant") return z.eingeplant_am ? `eingeplant am ${formatDatum(z.eingeplant_am)}, ans Lager` : "eingeplant, ans Lager";
  return null;
}

/**
 * Was beim Verschieben einer Zeile ans Lager geht, z. B. «12.5 kg ans Lager». Deckt die Menge auch frühere Bedarfe, steht
 * das dabei: diese verschwinden dann ebenfalls von der Liste.
 */
export function verschiebenMengeText(v: Pick<EinplanenVorschlag, "menge" | "menge_fehlt" | "einheit">, zeilen = 1): string {
  if (!(v.menge > 0)) return "schon gedeckt, nichts zu produzieren";
  const text = `${formatMengeLesbar(v.menge, v.einheit)} ans Lager`;
  return zeilen === 1 && v.menge_fehlt !== null && v.menge > v.menge_fehlt ? `${text}, davon ${formatMengeLesbar(v.menge_fehlt, v.einheit)} für diese Zeile und der Rest für frühere Bedarfe, die auch noch fehlen` : text;
}
