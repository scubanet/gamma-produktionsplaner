// Patisserie ein- und ausblenden (Wunsch Dominik 19.12.2026): «Die meisten Planungsfunktionen sind für uns nur die Küche
// wichtig. Patisserie läuft im Moment mehr oder weniger selbstständig, soll aber eventuell später zum ganzen Planer dazukommen.»
// Patisserie = Komponenten mit posten «Patisserie» (Systemzuteilung, PR #54). Der Trigger komponente_posten_nach hält den
// Posten pro Produkt gleich, darum gilt die Kennzeichnung auch für Produkte (Lager, Vorausplanung).
// Nur die Anzeige wird gefiltert; Daten, Summen der Datenbank und Häkchen bleiben unverändert.

/** Wahl im Gerät, gilt auf allen Seiten. */
export const PATISSERIE_SPEICHER = "gamma.patisserie";

/** Vorgabe: ausgeblendet. Eingeblendet nur, wenn jemand es gewählt hat. */
export const patisserieLesen = (text: string | null): boolean => text === "zeigen";
export const patisserieSchreiben = (zeigen: boolean) => (zeigen ? "zeigen" : "aus");

export type PatisserieKennung = { komponenten: Set<string>; produkte: Set<string>; rezepte: Set<string> };
export const KEINE_PATISSERIE: PatisserieKennung = { komponenten: new Set(), produkte: new Set(), rezepte: new Set() };

/** Rezepte zählen zur Patisserie, wenn eine Komponente der Patisserie sie verwendet (komponente.rezept_id). */
export function kennungAus(zeilen: { id: string; produkt_id: string | null; rezept_id: string | null }[]): PatisserieKennung {
  return {
    komponenten: new Set(zeilen.map((z) => z.id)),
    produkte: new Set(zeilen.flatMap((z) => (z.produkt_id ? [z.produkt_id] : []))),
    rezepte: new Set(zeilen.flatMap((z) => (z.rezept_id ? [z.rezept_id] : []))),
  };
}

export const istPatisserieKomponente = (k: PatisserieKennung, id: string | null | undefined) => !!id && k.komponenten.has(id);
export const istPatisserieRezept = (k: PatisserieKennung, id: string | null | undefined) => !!id && k.rezepte.has(id);
export const istPatisserieProdukt = (k: PatisserieKennung, id: string | null | undefined) => !!id && k.produkte.has(id);

/** Zeilen ohne Patisserie, wenn ausgeblendet; sonst unverändert (gleiche Liste, damit useMemo nichts neu rechnet). */
export function ohnePatisserie<T>(zeilen: T[], zeigen: boolean, ist: (z: T) => boolean): T[] {
  return zeigen ? zeilen : zeilen.filter((z) => !ist(z));
}

/** Wie viele Zeilen ausgeblendet sind; 0, wenn eingeblendet. */
export function ausgeblendet<T>(zeilen: T[], zeigen: boolean, ist: (z: T) => boolean): number {
  return zeigen ? 0 : zeilen.reduce((n, z) => n + (ist(z) ? 1 : 0), 0);
}

/** «3 Patisserie-Komponenten ausgeblendet.» */
export function hinweisText(anzahl: number, was: [string, string] = ["Zeile", "Zeilen"]): string {
  return `${anzahl} ${anzahl === 1 ? `Patisserie-${was[0]}` : `Patisserie-${was[1]}`} ausgeblendet.`;
}
