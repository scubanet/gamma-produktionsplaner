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

/** Letzte Kennung im Gerät, damit Desserts beim Öffnen nicht kurz erscheinen und auch ohne Netz ausgeblendet bleiben. */
export const KENNUNG_SPEICHER = "gamma.patisserie.kennung";

export type PatisserieZeile = { id: string; produkt_id: string | null; rezept_id: string | null; rezept?: { name: string } | null };
export type PatisserieKennung = { komponenten: Set<string>; produkte: Set<string>; rezepte: Set<string>; rezeptNamen: Set<string> };
export const KEINE_PATISSERIE: PatisserieKennung = { komponenten: new Set(), produkte: new Set(), rezepte: new Set(), rezeptNamen: new Set() };

/** Rezepte zählen zur Patisserie, wenn eine Komponente der Patisserie sie verwendet (komponente.rezept_id). */
export function kennungAus(zeilen: PatisserieZeile[]): PatisserieKennung {
  return {
    komponenten: new Set(zeilen.map((z) => z.id)),
    produkte: new Set(zeilen.flatMap((z) => (z.produkt_id ? [z.produkt_id] : []))),
    rezepte: new Set(zeilen.flatMap((z) => (z.rezept_id ? [z.rezept_id] : []))),
    rezeptNamen: new Set(zeilen.flatMap((z) => (z.rezept?.name ? [z.rezept.name] : []))),
  };
}

export const kennungSchreiben = (k: PatisserieKennung): string =>
  JSON.stringify({ komponenten: [...k.komponenten], produkte: [...k.produkte], rezepte: [...k.rezepte], rezeptNamen: [...k.rezeptNamen] });

/** Gespeicherte Kennung; fehlt sie oder ist sie unlesbar, die leere. */
export function kennungLesen(text: string | null): PatisserieKennung {
  try {
    const d = JSON.parse(text ?? "") as Record<keyof PatisserieKennung, string[]>;
    return { komponenten: new Set(d.komponenten), produkte: new Set(d.produkte), rezepte: new Set(d.rezepte), rezeptNamen: new Set(d.rezeptNamen) };
  } catch {
    return KEINE_PATISSERIE;
  }
}

/** Gericht im Gang oder in der Kategorie «Dessert» (Gerichte haben keinen Posten). */
export const istDessert = (g: { gang?: string | null; kategorie?: string | null }) => g.gang === "Dessert" || g.kategorie === "Dessert";

/** Gericht der Patisserie: ein Dessert, oder alle seine Komponenten gehören zur Patisserie (z.B. Brot und Butter). */
export function istPatisserieGericht(g: { gang?: string | null; kategorie?: string | null }, komponenten: (string | null)[], ist: (id: string | null) => boolean): boolean {
  return istDessert(g) || (komponenten.length > 0 && komponenten.every(ist));
}

/**
 * Artikel im Einkauf nennen ihre Komponenten nur als Text («Vanillecrème, Tarte Tatin»). Wahr, wenn der Text aus lauter
 * Namen der Patisserie besteht; braucht auch die Küche den Artikel, bleibt er mit der ganzen Menge auf der Liste.
 */
export function nurPatisserieNamen(text: string | null, namen: Set<string>): boolean {
  let rest = text?.trim() ?? "";
  if (!rest) return false;
  const lange = [...namen].sort((a, b) => b.length - a.length);
  while (rest) {
    const n = lange.find((x) => x && (rest === x || rest.startsWith(`${x}, `)));
    if (!n) return false;
    rest = rest.slice(n.length + 2);
  }
  return true;
}

/** Namen, die nur bei der Patisserie vorkommen (gleich heissende Komponenten der Küche zählen nicht). */
export function patisserieNamen(zeilen: { komponente_id: string | null; komponente: string | null }[], ist: (id: string | null) => boolean): Set<string> {
  const kueche = new Set(zeilen.filter((z) => !ist(z.komponente_id)).map((z) => z.komponente));
  return new Set(zeilen.flatMap((z) => (z.komponente && ist(z.komponente_id) && !kueche.has(z.komponente) ? [z.komponente] : [])));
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
