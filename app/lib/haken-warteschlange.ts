// Häkchen ohne Netz (Durchsicht 04.12.2026, U5). Fällt das WLAN in der Küche aus, bleibt ein Häkchen auf «Heute»
// stehen, wird auf dem Gerät gemerkt (localStorage) und nachgesendet, sobald das Netz zurück ist. Massgebend bleibt
// die Datenbank: lehnt sie ein nachgesendetes Häkchen ab, fällt es weg und die Seite meldet es.

export type WartendesHaekchen<Z> = { schluessel: string; tag: string; an: boolean; zeit: string; zeile: Z; kuerzel?: string };

const SPEICHER = "gamma.heute.warteschlange";

export function lesen<Z>(): WartendesHaekchen<Z>[] {
  try {
    const roh = JSON.parse(window.localStorage.getItem(SPEICHER) ?? "[]");
    return Array.isArray(roh) ? roh : [];
  } catch {
    return [];
  }
}

function schreiben<Z>(liste: WartendesHaekchen<Z>[]) {
  try {
    if (liste.length) window.localStorage.setItem(SPEICHER, JSON.stringify(liste));
    else window.localStorage.removeItem(SPEICHER);
  } catch {
    // Ohne Speicher geht das Häkchen beim Neuladen verloren; die Seite hat es gemeldet.
  }
}

/** Neuester Stand pro Zeile und Tag: ein zweites Antippen ersetzt das erste (an, dann wieder aus). */
export function einreihen<Z>(liste: WartendesHaekchen<Z>[], neu: WartendesHaekchen<Z>): WartendesHaekchen<Z>[] {
  return [...liste.filter((h) => !(h.schluessel === neu.schluessel && h.tag === neu.tag)), neu];
}

export function merken<Z>(neu: WartendesHaekchen<Z>) {
  schreiben(einreihen(lesen<Z>(), neu));
}

export function entfernen(schluessel: string, tag: string) {
  schreiben(lesen().filter((h) => !(h.schluessel === schluessel && h.tag === tag)));
}

/** Meldung der App bei fehlender Verbindung (lib/fehler.ts, Art «verbindung»). */
export const istVerbindungsfehler = (text: string | null) => !!text && text.startsWith("Keine Verbindung zum Server");

/** Geladene Zeilen mit den wartenden Häkchen überlagern, damit ein Neuladen ohne Netz-Bestätigung sie nicht zurücksetzt. */
export function ueberlagern<Z extends { schluessel: string; status: string }>(zeilen: Z[], tag: string, wartend: WartendesHaekchen<unknown>[]): Z[] {
  return zeilen.map((z) => {
    const h = wartend.find((w) => w.schluessel === z.schluessel && w.tag === tag);
    return h ? { ...z, status: h.an ? "erledigt" : "offen" } : z;
  });
}
