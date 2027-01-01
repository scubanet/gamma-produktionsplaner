import type { BereichFarbe, SideNavItem } from "./planer";
import { darf, sichtbar, type Recht, type Stufe } from "./stufe";

/**
 * auch: weitere Seiten, die zu diesem Eintrag zählen (z.B. beide Zuordnen-Seiten).
 * recht: Eintrag nur im Menü, wenn die Stufe dieses Recht hat; die Seite selbst bleibt erreichbar (z.B. Routinen über den Knopf auf «Heute»).
 */
export type Bereich = { label: string; href: string; auch?: string[]; recht?: Recht };
/** farbe: Farbe des Bereichs im Design System (Tokens bereich-*). */
export type Gruppe = { label: string; farbe: BereichFarbe; bereiche: Bereich[] };
export type NavEintrag = { label: string; href: string; current: boolean; farbe?: BereichFarbe };

// Fünf Bereiche nach Arbeitsweise, darunter genau eine Reihe Reiter; keine dritte Ebene mehr
// (Vorschlag Menüstruktur, Entscheide Dominik 16.12.2026). Die Adressen der Seiten sind unverändert.
// Heute: Tagesgeschäft der Küche. Anlässe: alles pro Anlass, Offerten als Reiter. Planung: Leitstand, Produktion, Einkaufsliste.
// Rezepte: Rezepte, Gerichte (früher «Katalog»), Systemzuteilung. Verwaltung: Datenpflege, die nicht täglich anfällt.
// «Scannen» ist kein Reiter mehr, sondern ein Knopf in der Kopfzeile (eigene Fläche ohne Navigation).
// «Stand» und «Ressourcen» stehen unter Anlässe, bis sie als Reiter in die Anlass-Akte ziehen (Schritt 2).
export const GRUPPEN: Gruppe[] = [
  {
    label: "Heute",
    farbe: "heute",
    bereiche: [
      { label: "Heute", href: "/heute/" },
      { label: "Küchenpass", href: "/kueche/" },
      { label: "Packen", href: "/packen/", auch: ["/packliste/"] },
      { label: "Lager", href: "/lager/" },
      { label: "Temperaturen", href: "/temperatur/" },
      { label: "Einkauf morgen", href: "/einkauf/morgen/" },
      { label: "Bestellen", href: "/bestellen/" },
    ],
  },
  {
    label: "Anlässe",
    farbe: "anlaesse",
    bereiche: [
      { label: "Anlässe", href: "/anlaesse/" },
      { label: "Offerten", href: "/offerten/" },
      { label: "Stand", href: "/produktion/stand/" },
      { label: "Ressourcen", href: "/ressourcen/" },
    ],
  },
  {
    label: "Planung",
    farbe: "planung",
    bereiche: [
      { label: "Leitstand", href: "/" },
      { label: "Produktion", href: "/produktion/" },
      { label: "Vorausplanung", href: "/produktion/vorausplanung/" },
      { label: "Auslastung", href: "/produktion/auslastung/" },
      { label: "Kontrolle", href: "/produktion/kontrolle/" },
      { label: "Wellen", href: "/produktion/wellen/" },
      { label: "Aufwand", href: "/produktion/aufwand/" },
      { label: "Einkaufsliste", href: "/einkauf/" },
      { label: "Rentabilität", href: "/rentabilitaet/" },
    ],
  },
  { label: "Rezepte", farbe: "rezepte", bereiche: [{ label: "Rezepte", href: "/rezepte/" }, { label: "Gerichte", href: "/katalog/" }, { label: "Systemzuteilung", href: "/systemzuteilung/" }] },
  {
    label: "Verwaltung",
    farbe: "verwaltung",
    bereiche: [
      { label: "Stammdaten", href: "/stammdaten/" },
      { label: "Lieferanten", href: "/einkauf/lieferanten/" },
      { label: "Preisliste", href: "/einkauf/preisliste/" },
      { label: "Artikel zuordnen", href: "/einkauf/zuordnen/" },
      { label: "Zutaten zuordnen", href: "/einkauf/zutaten/" },
      { label: "Routinen", href: "/heute/routinen/", recht: "planen" },
      { label: "Benutzer", href: "/benutzer/" },
    ],
  },
];

/** Flache Liste aller Seiten (alte SideNav in den Mockups). */
export const BEREICHE: Bereich[] = GRUPPEN.flatMap((g) => g.bereiche);

/** Knopf in der Kopfzeile; für die Stufe «Scannen» zugleich die Startseite. */
export const SCANNEN = "/scannen/";

const ohneSchraegstrich = (p: string) => (p.length > 1 ? p.replace(/\/+$/, "") : p);

/** Länge des Treffers: Pfad gleich oder darunter (z.B. /offerten/bearbeiten/ → Offerten); 0 = kein Treffer. Der Leitstand trifft nur genau. */
function treffer(href: string, aktuell: string): number {
  const h = ohneSchraegstrich(href);
  if (h === "/") return aktuell === "/" ? 1 : 0;
  return aktuell === h || aktuell.startsWith(`${h}/`) ? h.length : 0;
}

const laenge = (b: Bereich, aktuell: string) => Math.max(...[b.href, ...(b.auch ?? [])].map((h) => treffer(h, aktuell)));

/**
 * Seite, zu der ein Pfad gehört: die mit der längsten passenden Adresse. So zählt /produktion/wellen/ zu «Wellen»
 * und nicht zu «Produktion», /einkauf/preisliste/ zu «Preisliste» und nicht zur «Einkaufsliste».
 */
function bereichVon(aktuell: string, gruppen: Gruppe[]): { gruppe: Gruppe; bereich: Bereich } | null {
  let bester: { gruppe: Gruppe; bereich: Bereich } | null = null;
  let max = 0;
  for (const gruppe of gruppen)
    for (const bereich of gruppe.bereiche) {
      const l = laenge(bereich, aktuell);
      if (l > max) {
        max = l;
        bester = { gruppe, bereich };
      }
    }
  return bester;
}

/** Bereiche, die eine Stufe sieht; Bereiche ohne sichtbare Seite fallen weg. Ohne Stufe: alle. */
const gruppenFuer = (stufe?: Stufe): Gruppe[] =>
  stufe
    ? GRUPPEN.map((g) => ({ ...g, bereiche: g.bereiche.filter((b) => sichtbar(stufe, b.href) && (!b.recht || darf(stufe, b.recht))) })).filter((g) => g.bereiche.length > 0)
    : GRUPPEN;

/** Seiten für die Schnellsuche: alle, die die Stufe im Menü sieht, mit ihrem Bereich; dazu «Scannen». */
export function suchSeiten(stufe: Stufe): { label: string; href: string; gruppe: string }[] {
  const seiten = gruppenFuer(stufe).flatMap((g) => g.bereiche.map((b) => ({ label: b.label, href: b.href, gruppe: g.label })));
  return sichtbar(stufe, SCANNEN) ? [...seiten, { label: "Scannen", href: SCANNEN, gruppe: "Heute" }] : seiten;
}

export function navEintraege(pfad: string): SideNavItem[] {
  const b = bereichVon(ohneSchraegstrich(pfad), GRUPPEN)?.bereich;
  return BEREICHE.map((x) => ({ label: x.label, href: x.href, current: x === b }));
}

/** Hauptnavigation: ein Eintrag pro Bereich, verlinkt auf dessen erste Seite, die die Stufe sieht. */
export function hauptnav(pfad: string, stufe?: Stufe): NavEintrag[] {
  // Gesucht wird in allen Bereichen: eine Seite, die im Menü der Stufe fehlt (Routinen für die Küche), markiert trotzdem ihren Bereich nicht falsch.
  const g = bereichVon(ohneSchraegstrich(pfad), GRUPPEN)?.gruppe;
  return gruppenFuer(stufe).map((x) => ({ label: x.label, href: x.bereiche[0].href, current: x.label === g?.label, farbe: x.farbe }));
}

/** Farbe des Bereichs, zu dem eine Seite gehört; ohne Bereich (z.B. Etikett nachschlagen) die Vorgabe Bordeaux. */
export const bereichFarbe = (pfad: string): BereichFarbe => bereichVon(ohneSchraegstrich(pfad), GRUPPEN)?.gruppe.farbe ?? "heute";

/** Reiter des aktuellen Bereichs; leer, wenn die Stufe im Bereich nur eine Seite sieht. */
export function unternav(pfad: string, stufe?: Stufe): NavEintrag[] {
  const aktuell = ohneSchraegstrich(pfad);
  const fund = bereichVon(aktuell, GRUPPEN);
  const g = fund ? gruppenFuer(stufe).find((x) => x.label === fund.gruppe.label) : undefined;
  if (!g || g.bereiche.length < 2) return [];
  return g.bereiche.map((b) => ({ label: b.label, href: b.href, current: b.href === fund?.bereich.href }));
}

/** Seite des Tagesgeschäfts (Bereich «Heute»): grössere Schrift am iPad. */
export function istKuechenSeite(pfad: string): boolean {
  return bereichVon(ohneSchraegstrich(pfad), GRUPPEN)?.gruppe.label === "Heute";
}

export const ANMELDEN = "/anmelden/";

/**
 * Ziel nach der Anmeldung (?weiter=): nur Pfade dieser App. Abgelehnt werden fremde Adressen,
 * «//host» und «/\\host» (Browser lesen den Rückstrich als Schrägstrich) sowie Steuerzeichen.
 */
export function sichererPfad(p: string | null | undefined): string {
  if (!p || !p.startsWith("/") || p.startsWith("//")) return "/";
  if (/[\\\u0000-\u001f\u007f]/.test(p)) return "/";
  return p;
}

export function istOeffentlich(pfad: string): boolean {
  return ohneSchraegstrich(pfad) === ohneSchraegstrich(ANMELDEN);
}
