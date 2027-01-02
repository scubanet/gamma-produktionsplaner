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
 * Gesprochene Sätze («Zeig mir das Rezept Gulaschsuppe») gehen durch dieselbe Suche, siehe trefferGruppen.
 */

export type SuchSeite = { label: string; href: string; gruppe: string };
export type SuchAnlass = { id: string; name: string; nummer: string | null; kunde: string | null; datum: string | null; status: string };
export type SuchRezept = { id?: string; slug: string; name: string; untertitel: string | null; status: string; kategorie?: string | null };
export type SuchGericht = { id: string; name: string; code: string | null; kategorie: string; gang?: string | null };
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

export const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/ß/g, "ss");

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
function bester<T>(zeilen: T[], suche: string, felder: (z: T) => [string, (string | null | undefined)[]], gleich?: (a: T, b: T) => number, hoechstens = PRO_GRUPPE): T[] {
  const mitRang: { z: T; r: number }[] = [];
  for (const z of zeilen) {
    const [name, weitere] = felder(z);
    const r = rang(suche, name, weitere);
    if (r !== null) mitRang.push({ z, r });
  }
  mitRang.sort((a, b) => a.r - b.r || (gleich ? gleich(a.z, b.z) : felder(a.z)[0].localeCompare(felder(b.z)[0], "de-CH")));
  return mitRang.slice(0, hoechstens).map((x) => x.z);
}

/** Produktnummer als Suchwort: «P0627», «627» und «0627» finden dasselbe Produkt. */
const nrWoerter = (nr: number | null) => (nr == null ? [] : [produktCode(nr), String(nr), String(nr).padStart(4, "0")]);

export const anlassHref = (id: string) => `/anlaesse/bearbeiten/?id=${encodeURIComponent(id)}`;
export const gerichtHref = (id: string) => `/katalog/?g=${encodeURIComponent(id)}`;
export const komponenteHref = (id: string) => `/systemzuteilung/?k=${encodeURIComponent(id)}`;
export const suchRezeptHref = (slug: string) => `/rezepte/?r=${encodeURIComponent(slug)}`;

/**
 * Küchenwörter pro Seite: so sagt man es in der Küche, auch wenn die Seite anders heisst («Etiketten» → Küchenpass, Lager).
 * Ein Suchwort passt, wenn eines dieser Wörter damit beginnt. Nur Seiten aus dem Menü; der Test prüft die Adressen.
 */
export const KUECHENWOERTER: Record<string, string> = {
  "/heute/": "tagesliste aufgaben todo produzieren kochen auftauen abhaken",
  "/kueche/": "etiketten etikette drucken nachdrucken ausdrucken abhaken komponenten",
  "/packen/": "packliste lieferung einpacken kisten kiste paletten palette rollwagen ifco verladen ausliefern mitnehmen",
  "/lager/": "lagerbestand bestand vorrat etiketten tiefkühler kühlraum kühlzelle economat trockenlager inventar inventur",
  "/temperatur/": "temperatur kühlschrank haccp messen eintragen",
  "/einkauf/morgen/": "einkaufen einkaufsliste",
  "/bestellen/": "bestellung bestellungen nachbestellen lieferanten",
  "/anlaesse/": "events veranstaltungen spiele gästezahl gäste mep anrichten",
  "/offerten/": "angebot angebote",
  "/produktion/stand/": "fehlt fertig fortschritt produziert offen",
  "/ressourcen/": "personal geräte geschirr freelancer",
  "/": "übersicht überblick startseite",
  "/produktion/": "produktionsplan produktionsliste zuständig",
  "/produktion/vorausplanung/": "vorausplanen bedarf",
  "/produktion/kontrolle/": "kontrollieren prüfen warnungen",
  "/einkauf/": "einkaufen",
  "/rentabilitaet/": "umsatz gewinn",
  "/katalog/": "gericht katalog menü",
  "/systemzuteilung/": "haltbarkeit haltbar lagerung regenerieren regeneration",
  "/einkauf/preisliste/": "preise preis",
  "/benutzer/": "zugang zugänge passwort",
  "/scannen/": "scanner qr code",
};

/** Wörter ohne Suchwert in gesprochenen Sätzen. «heute», «morgen» und «fehlt» fehlen mit Absicht: Sie führen zu einer Seite. */
const FUELLWOERTER = new Set(
  norm(
    "ich du er sie es wir ihr man mir mich uns der die das den dem des ein eine einen einem einer und oder aber auch noch mal bitte gerne jetzt hier da dann " +
      "zeig zeige zeigen such suche suchen find finde finden öffne öffnen geh gehe gib gibt hol " +
      "wo was wie wer wann welche welcher welches viel viele lange " +
      "ist sind war hat habe haben kann könnte können muss müssen soll sollte will möchte brauche brauchen machen mache tun " +
      "von vom für zu zum zur in im an am auf aus bei beim mit nach über alle alles seite liste",
  ).split(" "),
);

/** Sagt jemand, was er sucht («Rezept Gulaschsuppe»), kommen zuerst nur Treffer dieser Art. */
const ART: Record<string, string> = {
  rezept: "Rezepte", rezepte: "Rezepte", rezeptur: "Rezepte",
  anlass: "Anlässe", anlasse: "Anlässe",
  gericht: "Gerichte", gerichte: "Gerichte",
  komponente: "Komponenten", komponenten: "Komponenten", produkt: "Komponenten", produkte: "Komponenten",
};

/** Satz auf die Wörter mit Suchwert kürzen: Satzzeichen und Füllwörter weg, die Art («Rezept») getrennt. */
export function kern(suche: string): { woerter: string[]; art: string | null } {
  const alle = norm(suche).split(/[^\p{L}\p{N}]+/u).filter((w) => w && !FUELLWOERTER.has(w));
  const artWort = alle.find((w) => ART[w]);
  const ohneArt = alle.filter((w) => !ART[w]);
  // Nur «Rezepte» gesagt: dann ist das Wort selbst die Suche.
  return ohneArt.length ? { woerter: ohneArt, art: artWort ? ART[artWort] : null } : { woerter: alle, art: null };
}

/** Passt ein Küchenwort der Seite? Ab drei Buchstaben, sonst käme bei jeder Taste eine andere Seite. */
function kuechenwort(href: string, suche: string): boolean {
  const eigene = norm(KUECHENWOERTER[href] ?? "").split(" ");
  const woerter = norm(suche).trim().split(/\s+/);
  return woerter.every((w) => w.length >= 3 && eigene.some((e) => e.startsWith(w)));
}

/**
 * Gruppen für den Dialog. Gruppen ohne Treffer fallen weg; Ziele, die die Stufe nicht sieht, ebenso.
 * Zuerst gilt die Suche wörtlich. Findet sie nichts, zählen nur die Wörter mit Suchwert; findet auch das nichts,
 * in jeder Gruppe die Treffer mit den meisten dieser Wörter («Gulaschsuppe Spengler Cup» → Rezept und Anlass).
 */
export function trefferGruppen(daten: SuchDaten, suche: string, stufe: Stufe): SchnellsucheGruppe[] {
  const genau = gruppenFuer(daten, suche, stufe);
  if (genau.length || !suche.trim()) return genau;
  const { woerter, art } = kern(suche);
  if (!woerter.length) return [];
  const nurArt = (g: SchnellsucheGruppe[]) => {
    const passend = g.filter((x) => x.label === art);
    return passend.length ? passend : g;
  };
  const alle = gruppenFuer(daten, woerter.join(" "), stufe);
  if (alle.length || woerter.length < 2) return nurArt(alle);

  const punkte = new Map<string, Map<string, { t: SchnellsucheTreffer; n: number }>>();
  for (const w of woerter.filter((x) => x.length >= 3))
    for (const g of gruppenFuer(daten, w, stufe, Infinity)) {
      const gruppe = punkte.get(g.label) ?? new Map<string, { t: SchnellsucheTreffer; n: number }>();
      punkte.set(g.label, gruppe);
      for (const t of g.items) gruppe.set(t.key, { t, n: (gruppe.get(t.key)?.n ?? 0) + 1 });
    }
  return nurArt(
    GRUPPEN_REIHENFOLGE.flatMap((label) => {
      const zeilen = [...(punkte.get(label)?.values() ?? [])];
      const max = Math.max(0, ...zeilen.map((z) => z.n));
      return zeilen.length ? [{ label, items: zeilen.filter((z) => z.n === max).slice(0, PRO_GRUPPE).map((z) => z.t) }] : [];
    }),
  );
}

const GRUPPEN_REIHENFOLGE = ["Seiten", "Anlässe", "Rezepte", "Gerichte", "Komponenten"];

/** Treffer, in denen jedes Wort der Suche vorkommt. */
function gruppenFuer(daten: SuchDaten, suche: string, stufe: Stufe, hoechstens = PRO_GRUPPE): SchnellsucheGruppe[] {
  if (!suche.trim()) return [];
  const darf = (href: string) => sichtbar(stufe, href.split("?")[0]);
  const gruppen: SchnellsucheGruppe[] = [];
  const dazu = (label: string, items: SchnellsucheTreffer[]) => {
    const sichtbare = items.filter((i) => darf(i.href));
    if (sichtbare.length) gruppen.push({ label, items: sichtbare });
  };

  dazu(
    "Seiten",
    bester(daten.seiten, suche, (s) => [s.label, [s.gruppe, kuechenwort(s.href, suche) ? suche : null]], () => 0, hoechstens).map((s) => ({ key: `s-${s.href}`, title: s.label, meta: s.gruppe, href: s.href })),
  );
  // Anlässe: bei gleichem Rang der neuste zuerst (Spengler Cup 2026 vor 2025).
  dazu(
    "Anlässe",
    bester(daten.anlaesse, suche, (a) => [a.name, [a.nummer, a.kunde]], (a, b) => (b.datum ?? "").localeCompare(a.datum ?? ""), hoechstens).map((a) => ({
      key: `a-${a.id}`,
      title: a.name,
      meta: [a.datum ? formatDatum(a.datum) : "[Datum]", statusLabel(a.status)].join(" · "),
      href: anlassHref(a.id),
    })),
  );
  dazu(
    "Rezepte",
    bester(daten.rezepte, suche, (r) => [r.name, [r.untertitel, r.slug]], undefined, hoechstens).map((r) => ({
      key: `r-${r.slug}`,
      title: r.name,
      meta: nichtFreigegeben(r.status) ? `Rezept ${statusText(r.status)}` : "Rezept",
      href: suchRezeptHref(r.slug),
    })),
  );
  dazu(
    "Gerichte",
    bester(daten.gerichte, suche, (g) => [g.name, [g.code]], undefined, hoechstens).map((g) => ({
      key: `g-${g.id}`,
      title: g.name,
      meta: [g.code, g.kategorie].filter(Boolean).join(" · "),
      href: gerichtHref(g.id),
    })),
  );
  dazu(
    "Komponenten",
    bester(daten.komponenten, suche, (k) => [k.name, nrWoerter(k.nr)], undefined, hoechstens).map((k) => ({
      key: `k-${k.id}`,
      title: k.name,
      meta: [k.nr == null ? null : produktCode(k.nr), k.kategorie].filter(Boolean).join(" · "),
      href: komponenteHref(k.id),
    })),
  );
  return gruppen;
}
