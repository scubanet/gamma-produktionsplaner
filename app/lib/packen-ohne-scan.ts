import { formatMengeLesbar, formatZahl } from "./format";
import type { Position } from "./packliste";

// Packen ohne Scan pro Beutel (Dominik 23.12.2026, Migration 20261224000500): ein Tipp bucht die nötigen Beutel, die
// ältesten zuerst, und verteilt sie auf Kisten. Gerechnet wird in der Datenbank (positionen_packen); hier nur Texte.

export type PackKiste = { code: string; titel: string; neu: boolean; inhalt: { produkt: string; beutel: number; menge: number; einheit: string }[] };
export type PackAntwort = {
  ergebnis: string;
  farbe: string;
  meldung: string;
  vorgang?: string | null;
  kisten?: PackKiste[];
  fehlt?: { produkt: string; menge: number | null; einheit: string }[];
};

/** «Kiste 4 (neu): 5 Beutel Rindsschulter (25 kg), 2 Beutel Jus (4 l)» */
export const inhaltText = (k: PackKiste): string =>
  `${k.titel}${k.neu ? " (neu)" : ""}: ${k.inhalt.map((i) => `${formatZahl(i.beutel)} Beutel ${i.produkt} (${formatMengeLesbar(i.menge, i.einheit)})`).join(", ")}`;

/** «Fehlt im Lager: 3 kg BBQ-Sauce»; ohne Menge im Bedarf ein Platzhalter. */
export const fehltText = (f: { produkt: string; menge: number | null; einheit: string }): string =>
  f.menge === null ? `${f.produkt}: Menge fehlt im Bedarf [Menge], bitte scannen` : `Fehlt im Lager: ${formatMengeLesbar(f.menge, f.einheit)} ${f.produkt}`;

/** Offene Positionen, die ein Tipp auf «Alles gepackt» bucht: Beutel, die im Lager sind, und alles ohne Etikett. */
export const packbar = (positionen: Position[]): Position[] =>
  positionen.filter((p) => !p.erledigt && p.zaehlt && !!p.position && (p.art === "abhaken" || ((p.lager_beutel ?? 0) > 0 && p.soll !== null)));
