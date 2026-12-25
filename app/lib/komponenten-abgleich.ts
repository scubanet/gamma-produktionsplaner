// Abgleich beim Menü-Import (Wunsch Dominik 25.12.2026: «Wenn Grissini aufgeführt werden, müssen die nicht als neu erfasst
// werden, sondern sieh zuerst nach, ob die schon bestehen»). Zerlegt ein Gericht aus dem PDF in Bestandteile und sucht zu
// jedem die bestehende Komponente. Reine Funktionen; es wird nie etwas neu angelegt, der Planer bestätigt jeden Vorschlag.
import { aehnlichkeit } from "./aehnlichkeit";

export type KomponenteEintrag = { id: string; name: string; kategorie: string };
export type Treffer<T extends KomponenteEintrag = KomponenteEintrag> = T & { score: number };
/** Bestandteil eines Gerichts aus dem PDF mit der gewählten bestehenden Komponente (leer = nicht verknüpft) und den ähnlichsten zur Auswahl. */
export type Bestandteil = { text: string; komponenteId: string; score: number | null; kandidaten: KomponenteEintrag[] };

/** Ab hier gilt ein Treffer als sicher genug, um ihn vorzuwählen. */
export const SICHER = 0.8;
/** Ab hier erscheint eine Komponente in der Auswahl. */
const MOEGLICH = 0.5;

const ohneKlammern = (s: string) => s.replace(/\([^)]*\)?/g, " ").replace(/\s+/g, " ").trim();
const klein = (s: string) => s.toLocaleLowerCase("de-CH").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ß/g, "ss").replace(/ø/g, "o").replace(/æ/g, "ae").replace(/œ/g, "oe");
/** Wörter ohne Beugungsendung: «Grissinis», «Oliven» und «Olive», «geschmorten» und «geschmorte» werden gleich. */
const staemme = (s: string) =>
  klein(s).split(/[^a-z0-9]+/).filter(Boolean).map((w) => (w.length > 4 ? w.replace(/(en|em|er|es|e|n|s)$/, "") : w));

/** Aufbereitete Namen, gemerkt: Beim Import wird jeder Bestandteil mit allen Komponenten verglichen. */
type Form = { text: string; klein: string; staemme: string[]; stamm: string; zusammen: string };
const formen = new Map<string, Form>();
function form(s: string): Form {
  const da = formen.get(s);
  if (da) return da;
  const text = ohneKlammern(s);
  const k = klein(text);
  const st = staemme(k);
  const f = { text, klein: k, staemme: st, stamm: st.join(""), zusammen: k.replace(/[^a-z0-9]/g, "") };
  if (formen.size > 20000) formen.clear();
  formen.set(s, f);
  return f;
}

/** Beiwort wie «frischem», «Gerösteter» (am Anfang gross): darf wegfallen, ein Hauptwort («Pilz-Risotto») nicht. */
const beiwort = (w: string, i: number) => (i === 0 || /^\p{Ll}/u.test(w)) && /\p{L}{2,}(e|er|en|em|es)$/u.test(w) && !/^ohne$/i.test(w);
const DIAET = /\b(vegan|laktosefrei|glutenfrei|alkoholfrei)/;
/** «vegan», «laktosefrei» … aus der Bezeichnung, auch in Klammern; sonst leer. */
export const diaetVon = (bezeichnung: string): string => DIAET.exec(klein(bezeichnung))?.[1] ?? "";
/** Höchster Wert für Treffer, die nur als Vorschlag gelten. */
const NUR_VORSCHLAG = SICHER - 0.05;

/** Wie gut passt die Komponente zum Text (0 bis 1)? Schreibfehler, Mehrzahl, Bindestrich und Wortfolge zählen kaum. */
export function passung(text: string, komponente: string): number {
  const t = form(text);
  const k = form(komponente);
  const a = t.staemme;
  const b = k.staemme;
  if (!a.length || !b.length) return 0;
  let s = Math.max(aehnlichkeit(a.join(" "), b.join(" ")), aehnlichkeit(t.stamm, k.stamm), aehnlichkeit(t.zusammen, k.zusammen));
  // «frischem Meerrettich» → Meerrettich: Die Komponente trägt das Hauptwort (das letzte), weg fallen nur Beiwörter.
  const rest = t.text.split(/[^\p{L}\p{N}]+/u).filter(Boolean).filter((_, i) => !b.includes(a[i]));
  const nurBeiwoerter = rest.every((w) => beiwort(w, t.text.startsWith(w) ? 0 : 1));
  if (rest.length && b.includes(a[a.length - 1]) && b.every((w) => a.includes(w))) {
    s = nurBeiwoerter ? Math.max(s, SICHER) : Math.min(Math.max(s, 0.6), NUR_VORSCHLAG);
  }
  // «Preiselbeeren» ist nicht «Preiselbeergel», «Orange-Öl» nicht «Orange»: gleicher Anfang, anderes Hauptwort.
  if ((k.stamm.startsWith(t.stamm) || t.stamm.startsWith(k.stamm)) && Math.abs(k.stamm.length - t.stamm.length) >= 2) s = Math.min(s, NUR_VORSCHLAG);
  // «Vegane Rüeblitorte» nie ungefragt auf eine Komponente ohne diese Angabe.
  const diaet = DIAET.exec(t.klein);
  if (diaet && !klein(komponente).includes(diaet[1])) s = Math.min(s, NUR_VORSCHLAG);
  // Zusatz in Klammern («… (IOS)», «… (Apéro)»): die Komponente ohne Zusatz geht vor.
  return /\(/.test(komponente) ? Math.max(0, s - 0.02) : s;
}

/** Die ähnlichsten bestehenden Komponenten, beste zuerst. */
export function komponentenTreffer<T extends KomponenteEintrag>(text: string, liste: T[], max = 5, ab = MOEGLICH): Treffer<T>[] {
  return liste
    .map((k) => ({ ...k, score: passung(text, k.name) }))
    .filter((k) => k.score >= ab)
    .sort((x, y) => y.score - x.score || x.name.length - y.name.length || x.name.localeCompare(y.name, "de-CH"))
    .slice(0, max);
}

const TRENNER = /\s*(?:[|,;:+&]|(?<![\p{L}\d-])(?:mit|und|auf|im|in|aus|vom|dazu|sowie|an)(?![\p{L}\d-]))\s*/iu;
const FUELLWORT = /^(?:\d+\s*(?:stk|stück|x)\.?\s+|(?:hausgemachte[rsnm]?|verschiedene[rsnm]?|gemischte[rsnm]?|variation|von|zum|zur|der|die|das|dem|den)\s+)+/i;
/** Umbruch im PDF mitten im Satz («… und karamellisierten: Sonnenblumenkernen») wieder zusammenfügen. */
const umbruchWeg = (s: string) => s.replace(/((?<![\p{L}-])\p{Ll}\p{L}*):\s+/gu, "$1 ");

/** «Kalbs-Involtini mit Rauchpaprika-Frischkäse auf Tomatenfocaccia» → drei Bestandteile. */
export function bestandteileAus(bezeichnung: string): string[] {
  const out: string[] = [];
  for (const t of umbruchWeg(ohneKlammern(bezeichnung)).split(TRENNER)) {
    const teil = (t ?? "").trim().replace(FUELLWORT, "").trim();
    if (teil.length >= 3 && /\p{L}{3}/u.test(teil) && !out.some((x) => klein(x) === klein(teil))) out.push(teil);
  }
  return out;
}

const bestandteil = (text: string, t: Treffer | undefined, liste: KomponenteEintrag[]): Bestandteil => {
  const kandidaten: KomponenteEintrag[] = komponentenTreffer(text, liste).map(({ id, name, kategorie }) => ({ id, name, kategorie }));
  const gewaehlt = t && !kandidaten.some((k) => k.id === t.id) ? liste.find((k) => k.id === t.id) : undefined;
  return { text, komponenteId: t?.id ?? "", score: t?.score ?? null, kandidaten: gewaehlt ? [gewaehlt, ...kandidaten] : kandidaten };
};

/**
 * Bestandteile eines Gerichts mit Vorschlag. Heisst eine Komponente wie das ganze Gericht («Quiche mit Brokkoli und
 * Pinienkernen»), ist sie der einzige Bestandteil; sonst wird jeder Teil einzeln gesucht. Keine Komponente zweimal.
 */
export function bestandteile(bezeichnung: string, liste: KomponenteEintrag[]): Bestandteil[] {
  const teile = bestandteileAus(bezeichnung);
  const text = ohneKlammern(bezeichnung);
  const ganz = komponentenTreffer(text, liste, 1, SICHER)[0];
  if (ganz && teile.length > 1 && aehnlichkeit(text, ohneKlammern(ganz.name)) >= 0.9) return [bestandteil(text, ganz, liste)];
  // «Kalb: Tatar | Tartelette»: Im MEP-Sheet steht das Produkt über zwei Zeilen, gemeint ist «Kalbstatar».
  if (teile.length > 1 && /^[\p{L}-]+:/u.test(text)) {
    const sicher = (x: string) => komponentenTreffer(x, liste, 1, SICHER).length > 0;
    const zusammen = [`${teile[0]} ${teile[1]}`, `${teile[0]}s${teile[1]}`].find(sicher);
    if (zusammen && !sicher(teile[0]) && !sicher(teile[1])) teile.splice(0, 2, zusammen);
  }
  // Veganes Gericht: gibt es die Komponente auch vegan («Waldpilzragout vegan»), gilt diese.
  const diaet = diaetVon(bezeichnung);
  const passend = diaet
    ? liste.filter((k) => klein(k.name).includes(diaet)).map((k) => ({ ...k, name: klein(k.name).replace(new RegExp(`${diaet}\\p{L}*`, "u"), " ") }))
    : [];
  const vergeben = new Set<string>();
  return teile.map((teil) => {
    const t = [...komponentenTreffer(teil, passend, 5, SICHER), ...komponentenTreffer(teil, liste, 5, SICHER)].find((k) => !vergeben.has(k.id));
    if (t) vergeben.add(t.id);
    return bestandteil(teil, t, liste);
  });
}

/** Komponente, die genau so heisst (Gross/Klein und Leerzeichen egal), wie es auch die Datenbank prüft. */
export function gleicherName<T extends KomponenteEintrag>(name: string, liste: T[], kategorie = ""): T | undefined {
  const n = (s: string) => s.trim().replace(/\s+/g, " ").toLocaleLowerCase("de-CH");
  const gleich = liste.filter((k) => n(k.name) === n(name));
  return gleich.find((k) => k.kategorie === kategorie) ?? gleich[0];
}
