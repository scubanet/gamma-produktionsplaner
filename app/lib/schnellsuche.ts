import type { SchnellsucheGruppe, SchnellsucheTreffer } from "./planer";
import { formatDatum } from "./format";
import { produktCode } from "./lager";
import { statusLabel } from "./anlass";
import { nichtFreigegeben, statusText } from "./rezepte";
import { sichtbar, type Stufe } from "./stufe";

/**
 * Schnellsuche in der Kopfzeile (Cmd/Ctrl+K): Seiten, Anlässe, Rezepte, Gerichte und Komponenten.
 * Die Listen werden beim ersten Öffnen einmal geladen; gesucht wird hier, ohne Umlaute und Grossschreibung,
 * damit «bundner» auch «Bündner» findet und jede Taste sofort Treffer zeigt.
 */

export type SuchSeite = { label: string; href: string; gruppe: string };
export type SuchAnlass = { id: string; name: string; nummer: string | null; kunde: string | null; datum: string | null; status: string };
export type SuchRezept = { slug: string; name: string; untertitel: string | null; status: string };
export type SuchGericht = { id: string; name: string; code: string | null; kategorie: string };
export type SuchKomponente = { id: string; name: string; kategorie: string; nr: number | null };

export type SuchDaten = {
  seiten: SuchSeite[];
  anlaesse: SuchAnlass[];
  rezepte: SuchRezept[];
  gerichte: SuchGericht[];
  komponenten: SuchKomponente[];
};

/** Höchstens so viele Treffer pro Gruppe; wer mehr braucht, tippt weiter. */
export const PRO_GRUPPE = 6;

export const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/**
 * Rang eines Treffers, kleiner ist besser; null = kein Treffer. Jedes Wort der Suche muss in einem Feld vorkommen.
 * 0: Name ist genau die Suche (oder der Code, z.B. «P0627»), 1: Name beginnt damit, 2: ein Wort im Namen beginnt damit, 3: irgendwo.
 */
export function rang(suche: string, name: string, weitere: (string | null | undefined)[] = []): number | null {
  const s = norm(suche).trim().replace(/\s+/g, " ");
  if (!s) return null;
  const n = norm(name);
  const alles = norm([name, ...weitere].filter(Boolean).join(" "));
  if (!s.split(" ").every((w) => alles.includes(w))) return null;
  if (n === s || weitere.some((w) => w && norm(w) === s)) return 0;
  if (n.startsWith(s)) return 1;
  if (n.split(/[\s\-–(«]+/).some((w) => w.startsWith(s.split(" ")[0]))) return 2;
  return 3;
}

/** Treffer einer Liste nach Rang, bei Gleichstand alphabetisch (oder nach Vorgabe), gekürzt auf PRO_GRUPPE. */
function bester<T>(zeilen: T[], suche: string, felder: (z: T) => [string, (string | null | undefined)[]], gleich?: (a: T, b: T) => number): T[] {
  const mitRang: { z: T; r: number }[] = [];
  for (const z of zeilen) {
    const [name, weitere] = felder(z);
    const r = rang(suche, name, weitere);
    if (r !== null) mitRang.push({ z, r });
  }
  mitRang.sort((a, b) => a.r - b.r || (gleich ? gleich(a.z, b.z) : felder(a.z)[0].localeCompare(felder(b.z)[0], "de-CH")));
  return mitRang.slice(0, PRO_GRUPPE).map((x) => x.z);
}

/** Produktnummer als Suchwort: «P0627», «627» und «0627» finden dasselbe Produkt. */
const nrWoerter = (nr: number | null) => (nr == null ? [] : [produktCode(nr), String(nr), String(nr).padStart(4, "0")]);

export const anlassHref = (id: string) => `/anlaesse/bearbeiten/?id=${encodeURIComponent(id)}`;
export const gerichtHref = (id: string) => `/katalog/?g=${encodeURIComponent(id)}`;
export const komponenteHref = (id: string) => `/systemzuteilung/?k=${encodeURIComponent(id)}`;
export const suchRezeptHref = (slug: string) => `/rezepte/?r=${encodeURIComponent(slug)}`;

/** Gruppen für den Dialog. Gruppen ohne Treffer fallen weg; Ziele, die die Stufe nicht sieht, ebenso. */
export function trefferGruppen(daten: SuchDaten, suche: string, stufe: Stufe): SchnellsucheGruppe[] {
  if (!suche.trim()) return [];
  const darf = (href: string) => sichtbar(stufe, href.split("?")[0]);
  const gruppen: SchnellsucheGruppe[] = [];
  const dazu = (label: string, items: SchnellsucheTreffer[]) => {
    const sichtbare = items.filter((i) => darf(i.href));
    if (sichtbare.length) gruppen.push({ label, items: sichtbare });
  };

  dazu(
    "Seiten",
    bester(daten.seiten, suche, (s) => [s.label, [s.gruppe]], () => 0).map((s) => ({ key: `s-${s.href}`, title: s.label, meta: s.gruppe, href: s.href })),
  );
  // Anlässe: bei gleichem Rang der neuste zuerst (Spengler Cup 2026 vor 2025).
  dazu(
    "Anlässe",
    bester(daten.anlaesse, suche, (a) => [a.name, [a.nummer, a.kunde]], (a, b) => (b.datum ?? "").localeCompare(a.datum ?? "")).map((a) => ({
      key: `a-${a.id}`,
      title: a.name,
      meta: [a.datum ? formatDatum(a.datum) : "[Datum]", statusLabel(a.status)].join(" · "),
      href: anlassHref(a.id),
    })),
  );
  dazu(
    "Rezepte",
    bester(daten.rezepte, suche, (r) => [r.name, [r.untertitel, r.slug]]).map((r) => ({
      key: `r-${r.slug}`,
      title: r.name,
      meta: nichtFreigegeben(r.status) ? `Rezept ${statusText(r.status)}` : "Rezept",
      href: suchRezeptHref(r.slug),
    })),
  );
  dazu(
    "Gerichte",
    bester(daten.gerichte, suche, (g) => [g.name, [g.code]]).map((g) => ({
      key: `g-${g.id}`,
      title: g.name,
      meta: [g.code, g.kategorie].filter(Boolean).join(" · "),
      href: gerichtHref(g.id),
    })),
  );
  dazu(
    "Komponenten",
    bester(daten.komponenten, suche, (k) => [k.name, nrWoerter(k.nr)]).map((k) => ({
      key: `k-${k.id}`,
      title: k.name,
      meta: [k.nr == null ? null : produktCode(k.nr), k.kategorie].filter(Boolean).join(" · "),
      href: komponenteHref(k.id),
    })),
  );
  return gruppen;
}
