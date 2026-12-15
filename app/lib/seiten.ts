// PostgREST liefert pro Abfrage höchstens 1000 Zeilen. Für Listen, die grösser werden können,
// seitenweise laden, damit nichts still abgeschnitten wird.
const SEITE = 1000;

export async function alleSeiten<T>(
  abfrage: (von: number, bis: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const alle: T[] = [];
  for (let von = 0; ; von += SEITE) {
    const r = await abfrage(von, von + SEITE - 1);
    if (r.error) throw r.error;
    const zeilen = r.data ?? [];
    alle.push(...zeilen);
    if (zeilen.length < SEITE) return alle;
  }
}

// Lange ID-Listen in `.in(...)` sprengen die Adresslänge (WEF 2027: 1207 Gerichte → «Bad Request»).
// Darum in Teilen abfragen; jeder Teil wird zusätzlich seitenweise geladen.
export const TEIL = 150;

export function teile<T>(liste: T[], groesse = TEIL): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < liste.length; i += groesse) out.push(liste.slice(i, i + groesse));
  return out;
}

export async function alleSeitenInTeilen<T>(
  ids: string[],
  abfrage: (teil: string[], von: number, bis: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
  groesse = TEIL,
): Promise<T[]> {
  const ergebnisse = await Promise.all(teile(ids, groesse).map((teil) => alleSeiten<T>((von, bis) => abfrage(teil, von, bis))));
  return ergebnisse.flat();
}
