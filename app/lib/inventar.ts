// Seite Lager › Inventar (Dominik 02.01.2027): die Inventare aller Monate ansehen, auf A4 drucken, als Excel sichern.
import { formatDatum } from "./format";
import type { Inventur } from "./inventur";
import type { ExcelSumme, ExcelZeile } from "./inventur-excel";

/**
 * Mit 0 Gezähltes gehört nicht auf die Inventarliste (Dominik 02.01.2027), auch nicht in die Zahl der Positionen.
 * Nicht Gezähltes (Menge leer) bleibt. Am Warenwert ändert sich nichts.
 */
export function ohneLeere<T extends { zeilen: ExcelZeile[]; summen: ExcelSumme[] }>(d: T): T {
  const leer = (art: string | null) => d.zeilen.filter((z) => z.art === art && z.menge === 0).length;
  return {
    ...d,
    zeilen: d.zeilen.filter((z) => z.menge !== 0),
    summen: d.summen.map((s) => ({ ...s, positionen: (s.positionen ?? 0) - leer(s.art), gezaehlt: (s.gezaehlt ?? 0) - leer(s.art) })),
  };
}

/** «Dezember 2026»: der Monat des Stichtags. */
export const monat = (stichtag: string) => new Intl.DateTimeFormat("de-CH", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${stichtag}T00:00:00Z`));

/** Auswahl der Inventare, neuster Stichtag zuoberst; verworfene fehlen. Der Stichtag steht dabei, wenn ein Monat mehrere hat. */
export const inventarAuswahl = (liste: Inventur[]) => {
  const gueltig = liste.filter((i) => !i.verworfen_am);
  const mehrere = (i: Inventur) => gueltig.filter((x) => x.stichtag.slice(0, 7) === i.stichtag.slice(0, 7)).length > 1;
  return gueltig
    .sort((a, b) => b.stichtag.localeCompare(a.stichtag) || b.gestartet_am.localeCompare(a.gestartet_am))
    .map((i) => ({ value: i.id, label: `${monat(i.stichtag)}${mehrere(i) ? `, ${formatDatum(i.stichtag)}` : ""}${i.gebucht_am ? "" : " (Entwurf)"}` }));
};

export type Anzeige = "gezaehlt" | "nicht_gezaehlt" | "alle";
const ARTEN = [{ art: "beutel", titel: "Eigenproduktion" }, { art: "zukauf", titel: "Zukauf und Rohware" }];

/** Zeilen nach Art, darin nach Kategorie oder Lieferant und Name, in derselben Reihenfolge wie im Excel. */
export function inventarGruppen(zeilen: ExcelZeile[], anzeige: Anzeige, trifft: (z: ExcelZeile) => boolean = () => true) {
  const de = (a: string | null, b: string | null) => (a ?? "").localeCompare(b ?? "", "de-CH");
  const passt = (z: ExcelZeile) => (anzeige === "alle" || (z.menge === null) === (anzeige === "nicht_gezaehlt")) && trifft(z);
  return ARTEN.map((a) => ({ ...a, zeilen: zeilen.filter((z) => z.art === a.art && passt(z)).sort((x, y) => de(x.gruppe, y.gruppe) || de(x.bezeichnung, y.bezeichnung)) })).filter((g) => g.zeilen.length);
}
