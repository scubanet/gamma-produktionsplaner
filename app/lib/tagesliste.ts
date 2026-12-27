// Tagesliste «Heute» (Entscheid Dominik, 04.12.2026): alle Aufgaben eines Tages aus der Funktion tagesliste().
// Die Datenbank liefert Aufgaben, Status und Herleitung; hier stehen nur Gruppierung, Texte und Zählung.
import type { Database } from "./database.types";

export type TagesZeile = Database["public"]["Functions"]["tagesliste"]["Returns"][number] & {
  /** Als dringend markiert (Tabelle tagesliste_dringend, Wunsch Dominik 27.12.2026); setzt dringendAnwenden. */
  dringend?: boolean;
};

/** Total pro Komponente, die mehrfach in der Produktion steht (Funktion tagesliste_buendel). */
export type BuendelSumme = Database["public"]["Functions"]["tagesliste_buendel"]["Returns"][number];

export type Gruppierung = "person" | "bereich";

export const BEREICHE: Record<string, string> = {
  kontrolle: "Kontrolle",
  produktion: "Produktion",
  vorbereiten: "Vorbereiten für morgen",
  lager: "Lager",
  etiketten: "Etiketten",
  packen: "Packen und Verladen",
  routine: "Routinen",
};

/** Gruppe ohne Person und ohne Rolle (Kontrolle, Lager, Etiketten, Packen, Routinen ohne Rolle): betrifft das ganze Team. */
export const ALLE = "Alle";

export const istErledigt = (z: Pick<TagesZeile, "status">) => z.status === "erledigt";

/** Abhaken direkt in der Liste geht nur, wo die Datenbank ein Häkchen kennt; der Rest erledigt sich über die verlinkte Seite. */
export const abhakbar = (z: Pick<TagesZeile, "abhaken">) => z.abhaken === "produktion" || z.abhaken === "produktion_anlass" || z.abhaken === "tagesaufgabe" || z.abhaken === "termin" || z.abhaken === "lagerproduktion";

/** Gruppe einer Zeile: zuständige Person, sonst Rolle (Hauptrolle des Rezepts oder der Routine), sonst «Alle» bzw. der Bereich. */
export function gruppeVon(z: Pick<TagesZeile, "zustaendig" | "rolle" | "bereich">, nach: Gruppierung): string {
  if (nach === "bereich") return BEREICHE[z.bereich] ?? z.bereich;
  if (z.zustaendig) return z.zustaendig;
  if (z.rolle) return `${z.rolle} (Rolle)`;
  return z.bereich === "produktion" ? "[Rolle]" : ALLE;
}

/**
 * Gruppen in fester Reihenfolge: nach Bereich in der Reihenfolge der Datenbank (sortierung);
 * nach Person zuerst «Alle», dann Personen, dann Rollen, dann ohne Rolle, je alphabetisch.
 * In der Gruppe: Dringendes zuerst, dann Überfälliges, dann nach Sortierung und Titel.
 */
export function gruppieren(zeilen: TagesZeile[], nach: Gruppierung): { titel: string; zeilen: TagesZeile[] }[] {
  const m = new Map<string, TagesZeile[]>();
  for (const z of zeilen) {
    const g = gruppeVon(z, nach);
    m.set(g, [...(m.get(g) ?? []), z]);
  }
  const rang = (titel: string, liste: TagesZeile[]) => {
    if (nach === "bereich") return Math.min(...liste.map((z) => z.sortierung ?? 99));
    if (titel === ALLE) return 0;
    if (titel === "[Rolle]") return 3;
    return titel.endsWith(" (Rolle)") ? 2 : 1;
  };
  const sortiert = [...m.entries()].map(([titel, liste]) => ({ titel, zeilen: liste.sort(zeilenFolge) }));
  return sortiert.sort((a, b) => rang(a.titel, a.zeilen) - rang(b.titel, b.zeilen) || a.titel.localeCompare(b.titel, "de-CH"));
}

function zeilenFolge(a: TagesZeile, b: TagesZeile): number {
  const ue = (z: TagesZeile) => (z.status === "ueberfaellig" ? 0 : 1);
  const dr = (z: TagesZeile) => (z.dringend ? 0 : 1);
  return dr(a) - dr(b) || ue(a) - ue(b) || (a.sortierung ?? 99) - (b.sortierung ?? 99) || (a.titel ?? "").localeCompare(b.titel ?? "", "de-CH");
}

export function stand(zeilen: Pick<TagesZeile, "status">[]): { erledigt: number; total: number } {
  return { erledigt: zeilen.filter(istErledigt).length, total: zeilen.length };
}

/** Dringend markieren lässt sich jede Produktion (ein Produkt), nicht aber Kontrolle, Routinen oder Packen. */
export const markierbar = (z: Pick<TagesZeile, "bereich" | "komponente_id">) => z.bereich === "produktion" && !!z.komponente_id;

/** Markierungen auf die Zeilen legen. */
export function dringendAnwenden(zeilen: TagesZeile[], dringend: ReadonlySet<string>): TagesZeile[] {
  if (!dringend.size) return zeilen;
  return zeilen.map((z) => (dringend.has(z.schluessel) ? { ...z, dringend: true } : z));
}

/** Hinweis «dringend» zeigen: nur solange die Produktion offen ist. */
export const istDringend = (z: Pick<TagesZeile, "dringend" | "status">) => !!z.dringend && !istErledigt(z);

/** Kurztext zum Status für Bildschirm und Druck. */
export function statusText(status: string): string | null {
  switch (status) {
    case "ueberfaellig":
      return "überfällig";
    case "abweichung":
      return "Abweichung";
    default:
      return null;
  }
}

/**
 * Auftauen und «Aus dem Lager» gehören auf die Packliste, nicht auf «Heute» (Wunsch Dominik 17.12.2026: «Die einzelnen
 * Positionen haben da nichts verloren»). Die Datenbank liefert sie weiter; «Läuft ab» und «Entsorgen» bleiben auf der Liste.
 */
const AUF_PACKLISTE = new Set(["auftauen", "lager", "lagerware"]);

export const aufPackliste = (z: Pick<TagesZeile, "schluessel">) => AUF_PACKLISTE.has(z.schluessel.split("|")[0]);

export const ohnePackliste = <T extends Pick<TagesZeile, "schluessel">>(zeilen: T[]): T[] => zeilen.filter((z) => !aufPackliste(z));

/**
 * Posten-Filter (Wunsch Dominik 17.12.2026: «Patisserie soll eine eigene Liste haben»).
 * Patisserie = Zeilen zu Komponenten mit posten «Patisserie» (Systemzuteilung, PR #54); Küche = alles andere,
 * auch Kontrolle, Routinen und Packen ohne Komponente (Annahme: diese gehören zur Küchenliste).
 */
export type PostenWahl = "alle" | "kueche" | "patisserie";

export const POSTEN_OPTIONEN: { value: PostenWahl; label: string }[] = [
  { value: "alle", label: "Alle" },
  { value: "kueche", label: "Küche" },
  { value: "patisserie", label: "Patisserie" },
];

export const postenLesen = (text: string | null): PostenWahl => (text === "kueche" || text === "patisserie" ? text : "alle");

export const istPatisserie = (z: Pick<TagesZeile, "komponente_id">, patisserie: Set<string>) => !!z.komponente_id && patisserie.has(z.komponente_id);

export function nachPosten<T extends Pick<TagesZeile, "komponente_id">>(zeilen: T[], wahl: PostenWahl, patisserie: Set<string>): T[] {
  if (wahl === "alle") return zeilen;
  return zeilen.filter((z) => istPatisserie(z, patisserie) === (wahl === "patisserie"));
}

/** Zusatz im Titel (Bildschirm und Druck), damit das Blatt der Patisserie nicht mit der ganzen Liste verwechselt wird. */
export const postenTitel = (wahl: PostenWahl) => (wahl === "kueche" ? " · Küche" : wahl === "patisserie" ? " · Patisserie" : "");

/** Adresse der Liste für einen Tag (QR-Code auf dem Blatt). */
export function tageslisteHref(tag: string, origin = ""): string {
  return `${origin}/heute/?tag=${tag}`;
}

/** Rezept aus der Tagesliste öffnen; der Rückweg führt zur selben Tagesliste (Wunsch Dominik 16.12.2026). */
export function heuteRezeptHref(slug: string, tag: string): string {
  return `/rezepte/?r=${encodeURIComponent(slug)}&von=heute&tag=${tag}`;
}

/** Rezept zu einer Zeile: nur bei Produktion, und nur, wenn die Komponente ein Rezept hat. */
export function rezeptSlugVon(z: Pick<TagesZeile, "bereich" | "komponente_id">, slugs: Map<string, string>): string | null {
  if (z.bereich !== "produktion" || !z.komponente_id) return null;
  return slugs.get(z.komponente_id) ?? null;
}

/** Dokumenttitel beim Drucken: «Tagesliste 04.12.2026», damit «Als PDF sichern» einen sprechenden Namen vorschlägt. */
export function druckTitel(tag: string): string {
  const [j, m, t] = tag.split("-");
  return `Tagesliste ${t}.${m}.${j}`;
}

/** Datum aus der Adresse (?tag=JJJJ-MM-TT), sonst heute. */
export function tagLesen(text: string | null, heute: string): string {
  return text && /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(Date.parse(text)) ? text : heute;
}

/**
 * Letzter Tag, den die Liste abdeckt (wie in tagesliste()): produziert wird Montag bis Freitag, darum reicht die Liste
 * am Freitag bis Sonntag (Wunsch Dominik, 04.12.2026). Feiertage sind nicht berücksichtigt.
 */
export function bisTag(tag: string): string {
  const d = new Date(`${tag}T12:00:00Z`);
  if (d.getUTCDay() !== 5) return tag;
  d.setUTCDate(d.getUTCDate() + 2);
  return d.toISOString().slice(0, 10);
}

const WOCHENTAGE = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];

/** «Sa 05.12.» für Aufgaben, die nicht am Tag der Liste fällig sind. */
export function tagKurz(iso: string): string {
  const [, m, t] = iso.split("-");
  return `${WOCHENTAGE[new Date(`${iso}T12:00:00Z`).getUTCDay()]} ${t}.${m}.`;
}

/** Fälligkeit anzeigen, wenn die Aufgabe an einem späteren Tag als dem der Liste fällig ist (Freitag mit Wochenende). */
export function faelligText(z: Pick<TagesZeile, "faellig_am" | "status">, tag: string): string | null {
  return z.faellig_am && z.faellig_am > tag && z.status !== "ueberfaellig" ? tagKurz(z.faellig_am) : null;
}

const isoPlus = (iso: string, tage: number) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + tage);
  return d.toISOString().slice(0, 10);
};
const istWochenende = (iso: string) => [0, 6].includes(new Date(`${iso}T12:00:00Z`).getUTCDay());

/** Die nächsten n Produktionstage nach heute (Mo–Fr), für die Tagesauswahl. */
export function naechsteArbeitstage(heute: string, n: number): string[] {
  const tage: string[] = [];
  for (let t = isoPlus(heute, 1); tage.length < n; t = isoPlus(t, 1)) if (!istWochenende(t)) tage.push(t);
  return tage;
}

/**
 * Tage für die Schnellauswahl auf «Heute»: die nächsten n Produktionstage (Mo–Fr) und die Samstage und Sonntage dazwischen.
 * Bei Spezialanlässen arbeitet die Küche auch am Wochenende und braucht dann eine eigene Liste (Wunsch Dominik, 17.12.2026).
 */
export function naechsteTage(heute: string, n: number): string[] {
  const arbeitstage = naechsteArbeitstage(heute, n);
  const tage: string[] = [];
  for (let t = isoPlus(heute, 1); t <= arbeitstage[arbeitstage.length - 1]; t = isoPlus(t, 1)) tage.push(t);
  return tage;
}

/** Samstag oder Sonntag: eine Liste für einen Wochenendeinsatz. */
export function istWochenendtag(iso: string): boolean {
  return istWochenende(iso);
}

/** Freitag derselben Woche (oder der Tag selbst, wenn er ein Freitag ist; am Wochenende der nächste Freitag). */
export function freitagAb(tag: string): string {
  let t = tag;
  while (new Date(`${t}T12:00:00Z`).getUTCDay() !== 5) t = isoPlus(t, 1);
  return t;
}

/** Sonntag derselben Woche (oder der Tag selbst, wenn er ein Sonntag ist): Ende eines Wochenendeinsatzes. */
export function sonntagAb(tag: string): string {
  let t = tag;
  while (new Date(`${t}T12:00:00Z`).getUTCDay() !== 0) t = isoPlus(t, 1);
  return t;
}

/** Höchstens so viele Listen auf einmal drucken. */
export const MEHRERE_TAGE_MAX = 10;

/**
 * Tage für den Druck mehrerer Listen: von «von» bis «bis» die Produktionstage Mo–Fr (der Freitag enthält das Wochenende).
 * Ein Starttag am Wochenende bleibt drin, weil er bewusst gewählt ist. Mit «mitWochenende» kommen Samstag und Sonntag
 * je als eigene Liste dazu (Wochenendeinsatz bei Spezialanlässen).
 */
export function druckTage(von: string, bis: string, mitWochenende = false): string[] | { fehler: string } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(von) || !/^\d{4}-\d{2}-\d{2}$/.test(bis)) return { fehler: "Bitte beide Tage wählen." };
  if (bis < von) return { fehler: "«Bis» liegt vor «Von»." };
  const tage: string[] = [];
  for (let t = von; t <= bis; t = isoPlus(t, 1)) if (mitWochenende || t === von || !istWochenende(t)) tage.push(t);
  if (tage.length > MEHRERE_TAGE_MAX) return { fehler: `Höchstens ${MEHRERE_TAGE_MAX} Tage auf einmal.` };
  return tage;
}

/**
 * Ziel des Links einer Zeile. Produktion pro Anlass öffnet im Küchenpass gleich diesen Anlass
 * (/kueche/?ansicht=anlaesse&anlass=<id>), statt nur die Ansicht «Anlässe».
 */
export function zielVon(z: { link: string | null; anlass_id: string | null }): string | null {
  if (!z.link) return null;
  if (!z.anlass_id || !z.link.startsWith("/kueche/") || !z.link.includes("ansicht=anlaesse") || z.link.includes("anlass=")) return z.link;
  return `${z.link}&anlass=${encodeURIComponent(z.anlass_id)}`;
}

/** Gleiche Produktion (dieselbe Komponente) aus mehreren Anlässen oder Terminen, oder eine einzelne Aufgabe. */
export type Buendel = { schluessel: string; titel: string; zeilen: TagesZeile[] };

/**
 * Produktionszeilen derselben Komponente zusammenfassen (Wunsch Dominik, 05.12.2026: zweimal «Sandwich Personalessen»).
 * Jede Zeile behält ihr eigenes Häkchen (pro Anlass bzw. Termin); das Bündel steht dort, wo seine erste Zeile stand.
 */
export function buendeln(zeilen: TagesZeile[]): Buendel[] {
  const liste: Buendel[] = [];
  const nachKomponente = new Map<string, Buendel>();
  for (const z of zeilen) {
    const k = z.bereich === "produktion" && z.komponente_id ? z.komponente_id : null;
    const da = k ? nachKomponente.get(k) : undefined;
    if (da) {
      da.zeilen.push(z);
      continue;
    }
    const b: Buendel = { schluessel: z.schluessel, titel: z.titel, zeilen: [z] };
    liste.push(b);
    if (k) nachKomponente.set(k, b);
  }
  return liste;
}

/** Menge einer Produktionszeile (erster Teil von «detail», z. B. «1.35 kg»). */
export const mengeVon = (z: Pick<TagesZeile, "detail">) => (z.detail ?? "").split(" · ")[0] || "[Menge]";

/** Steht im Detail vorne eine Menge? Nur bei Produktion; andere Bereiche beginnen mit Text («täglich», «4 von 7 gemessen»). */
export const mengeVorne = (z: Pick<TagesZeile, "bereich" | "detail">) => z.bereich === "produktion" && /^\d/.test(z.detail ?? "");

/** Die Mengen eines Bündels nebeneinander, z. B. «1.35 kg + 0.45 kg» (die App rechnet nicht zusammen). */
export const mengenText = (b: Buendel) => b.zeilen.map(mengeVon).join(" + ");

/** Detail einer Zeile im Bündel ohne die Menge vorne (die steht schon in der Zeile), z. B. «Adventsapéro Gut Altstad Meggen». */
export const bezugVon = (z: Pick<TagesZeile, "detail">) => (z.detail ?? "").split(" · ").slice(1).join(" · ");

/**
 * Kopf eines Bündels (Wunsch Dominik 06.12.2026, «besser ersichtlich»): Total aus der Datenbank (tagesliste_buendel);
 * fehlt es (verschiedene Einheiten, Menge fehlt), stehen die Mengen nebeneinander. Herleitung immer aus der Datenbank.
 */
export function buendelKopf(b: Buendel, summen: Map<string, BuendelSumme>): { total: string; herleitung: string | null; anzahl: string } {
  const k = b.zeilen[0]?.komponente_id;
  const s = k ? summen.get(k) : undefined;
  const bezuege = new Set(b.zeilen.map((z) => z.anlass_id ?? `${z.saison_id}|${z.welle_nr}`)).size;
  const nurAnlaesse = b.zeilen.every((z) => z.anlass_id);
  const anzahl = nurAnlaesse ? `Für ${bezuege} ${bezuege === 1 ? "Anlass" : "Anlässe"}` : `${b.zeilen.length} Positionen`;
  return { total: s?.total ?? mengenText(b), herleitung: s?.herleitung ?? null, anzahl };
}

/** Name einer Zeile im Bündel: der Anlass (bzw. Saison und Welle), der Produktname steht im Kopf. */
export const anlassVon = (z: Pick<TagesZeile, "detail" | "titel">) => bezugVon(z) || z.titel;

/**
 * Sammel-Häkchen im Kopf (Entscheid Dominik 06.12.2026): hakt alle offenen Zeilen ab, die sich in der Liste abhaken lassen;
 * sind schon alle erledigt, nimmt es alle zurück. Jede Zeile behält ihr eigenes Häkchen in ihrer Tabelle.
 */
export function sammelHaken(b: Buendel): { an: boolean; zeilen: TagesZeile[]; erledigt: number; total: number; teilweise: boolean } {
  const haken = b.zeilen.filter(abhakbar);
  const erledigt = b.zeilen.filter(istErledigt).length;
  const alle = haken.length > 0 && haken.every(istErledigt);
  return {
    an: !alle,
    zeilen: alle ? haken : haken.filter((z) => !istErledigt(z)),
    erledigt,
    total: b.zeilen.length,
    teilweise: erledigt > 0 && erledigt < b.zeilen.length,
  };
}
