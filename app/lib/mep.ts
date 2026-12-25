// Mep-Liste pro Anlass (Vorschlag 11.12.2026, von Dominik freigegeben): das MEP-Sheet aus Bp Event im Planer.
// Mengen, Herleitung, Stand und Häkchen rechnet die Datenbank (View mep_liste); hier nur Gruppieren und Beschriften.
import { formatZahl } from "./format";
import { istDessert } from "./patisserie";

/** Zeile der View mep_liste: Service × Gericht × Komponente (Komponente leer bei einem Gericht ohne Komponenten). */
export type MepZeile = {
  anlass_id: string | null;
  service_id: string | null;
  service: string | null;
  service_datum: string | null;
  gaeste: number | null;
  service_reihenfolge: number | null;
  linie_gericht_id: string | null;
  gang: string | null;
  gericht: string | null;
  gericht_reihenfolge: number | null;
  anteil: number | null;
  gericht_id: string | null;
  geschirr: string | null;
  sauce: string | null;
  garnitur: string | null;
  notiz: string | null;
  notiz_kuerzel: string | null;
  notiz_am: string | null;
  linie_komponente_id: string | null;
  komponente_id: string | null;
  komponente: string | null;
  komponente_reihenfolge: number | null;
  menge_pro_gast: number | null;
  einheit: string | null;
  menge: number | null;
  einheit_total: string | null;
  herleitung: string | null;
  system: string[] | null;
  regeneration: string | null;
  posten: string | null;
  ab_lager: boolean | null;
  stand: string | null;
  produziert_am: string | null;
  mep_am: string | null;
  mep_kuerzel: string | null;
  stueck_g: number | null;
  stueck: number | null;
};

export type MepKomponente = {
  id: string;
  name: string;
  menge: number | null;
  einheit: string | null;
  herleitung: string | null;
  system: string[];
  regeneration: string | null;
  patisserie: boolean;
  stand: string | null;
  /** Standard-Lagerort des Produkts; null = nicht zugeteilt. */
  lagerort: string | null;
  mepAm: string | null;
  mepKuerzel: string | null;
  reihenfolge: number;
};

export type MepGericht = {
  id: string;
  gang: string;
  bezeichnung: string;
  reihenfolge: number;
  gerichtId: string | null;
  geschirr: string | null;
  sauce: string | null;
  garnitur: string | null;
  notiz: string | null;
  notizKuerzel: string | null;
  notizAm: string | null;
  komponenten: MepKomponente[];
};

export type MepService = { id: string; name: string; datum: string | null; gaeste: number | null; reihenfolge: number };

/** Services des Anlasses in der Reihenfolge der Erfassung (für die Auswahl «Spiel» oder «Service» oben). */
export function mepServices(zeilen: MepZeile[]): MepService[] {
  const m = new Map<string, MepService>();
  for (const z of zeilen) {
    if (!z.service_id || m.has(z.service_id)) continue;
    m.set(z.service_id, { id: z.service_id, name: z.service ?? "[Service]", datum: z.service_datum, gaeste: z.gaeste, reihenfolge: z.service_reihenfolge ?? 0 });
  }
  return [...m.values()].sort((a, b) => a.reihenfolge - b.reihenfolge || (a.datum ?? "").localeCompare(b.datum ?? "") || a.name.localeCompare(b.name, "de-CH"));
}

/**
 * Gerichte eines Services in der Reihenfolge des Menüs, Komponenten in ihrer Reihenfolge.
 * orte: Komponenten-ID → Name des Lagerorts (Dominik 25.12.2026: Lagerort beim Stand, soweit zugeteilt).
 */
export function mepGerichte(zeilen: MepZeile[], serviceId: string, orte: Map<string, string> = new Map()): MepGericht[] {
  const m = new Map<string, MepGericht>();
  for (const z of zeilen) {
    if (z.service_id !== serviceId || !z.linie_gericht_id) continue;
    let g = m.get(z.linie_gericht_id);
    if (!g) {
      g = {
        id: z.linie_gericht_id,
        gang: z.gang ?? "",
        bezeichnung: z.gericht ?? "[Gericht]",
        reihenfolge: z.gericht_reihenfolge ?? 0,
        gerichtId: z.gericht_id,
        geschirr: z.geschirr,
        sauce: z.sauce,
        garnitur: z.garnitur,
        notiz: z.notiz,
        notizKuerzel: z.notiz_kuerzel,
        notizAm: z.notiz_am,
        komponenten: [],
      };
      m.set(z.linie_gericht_id, g);
    }
    if (z.linie_komponente_id) {
      g.komponenten.push({
        id: z.linie_komponente_id,
        name: z.komponente ?? "[Komponente]",
        menge: z.menge,
        einheit: z.einheit_total,
        herleitung: z.herleitung,
        system: z.system ?? [],
        regeneration: z.regeneration,
        patisserie: z.posten === "Patisserie",
        stand: z.stand,
        lagerort: (z.komponente_id && orte.get(z.komponente_id)) || null,
        mepAm: z.mep_am,
        mepKuerzel: z.mep_kuerzel,
        reihenfolge: z.komponente_reihenfolge ?? 0,
      });
    }
  }
  return [...m.values()]
    .map((g) => ({ ...g, komponenten: [...g.komponenten].sort((a, b) => a.reihenfolge - b.reihenfolge || a.name.localeCompare(b.name, "de-CH")) }))
    .sort((a, b) => a.reihenfolge - b.reihenfolge || a.bezeichnung.localeCompare(b.bezeichnung, "de-CH"));
}

/**
 * Mep-Liste nur für die Patisserie (Dominik 15.12.2026): nur Komponenten mit Posten «Patisserie»
 * (Systemzuteilung), Gerichte ohne solche Komponente fallen weg. Reihenfolge bleibt wie im Menü.
 */
export function mepNurPatisserie(gerichte: MepGericht[]): MepGericht[] {
  return gerichte
    .map((g) => ({ ...g, komponenten: g.komponenten.filter((k) => k.patisserie) }))
    .filter((g) => g.komponenten.length > 0);
}

/**
 * Mep-Liste ohne Patisserie (Patisserie ausgeblendet, 19.12.2026): Komponenten der Patisserie fallen weg, ebenso Gerichte,
 * die nur aus solchen bestehen, und der ganze Gang «Dessert» (23.12.2026). Andere Gerichte ohne Komponenten (noch nicht
 * erfasst) bleiben stehen.
 */
export function mepOhnePatisserie(gerichte: MepGericht[]): MepGericht[] {
  return gerichte
    .filter((g) => !istDessert(g))
    .map((g) => ({ g, rest: g.komponenten.filter((k) => !k.patisserie) }))
    .filter(({ g, rest }) => rest.length > 0 || g.komponenten.length === 0)
    .map(({ g, rest }) => ({ ...g, komponenten: rest }));
}

/** Wie viele Komponenten mepOhnePatisserie weglässt; ein Dessert ohne Komponenten zählt als eine. */
export const mepPatisserieZahl = (gerichte: MepGericht[]) =>
  gerichte.reduce((n, g) => n + (istDessert(g) ? Math.max(1, g.komponenten.length) : g.komponenten.filter((k) => k.patisserie).length), 0);

const PRAEFIX = /^([^:()]{2,40}):\s+([\s\S]+)$/;
const ANNAHME = /\s*\(([^()]*Annahme[^()]*)\)\s*$/i;

/**
 * Rubrik wie im MEP-Sheet: der Teil vor «:» in der Bezeichnung («Livestation 2 & 4: Kalbsnierstück …»), sonst der Gang.
 * Name ohne diesen Teil; eine Klammer mit «Annahme» am Ende kommt als eigener Hinweis.
 */
export function gerichtTitel(g: Pick<MepGericht, "bezeichnung" | "gang">): { rubrik: string; name: string; annahme: string | null } {
  let name = g.bezeichnung.trim();
  let rubrik = g.gang || "Weitere";
  const p = PRAEFIX.exec(name);
  if (p) {
    rubrik = p[1].trim();
    name = p[2].trim();
  }
  const a = ANNAHME.exec(name);
  const annahme = a ? a[1].trim() : null;
  if (a) name = name.slice(0, a.index).trim();
  return { rubrik, name, annahme };
}

/** Aufeinanderfolgende Gerichte derselben Rubrik bilden einen Block (wie im MEP-Sheet). */
export function mepRubriken(gerichte: MepGericht[]): { rubrik: string; gerichte: MepGericht[] }[] {
  const out: { rubrik: string; gerichte: MepGericht[] }[] = [];
  for (const g of gerichte) {
    const { rubrik } = gerichtTitel(g);
    const letzte = out[out.length - 1];
    if (letzte && letzte.rubrik === rubrik) letzte.gerichte.push(g);
    else out.push({ rubrik, gerichte: [g] });
  }
  return out;
}

/** Menge für die Küche: unter 1 kg in g, unter 1 l in dl, Stück ganz. */
export function mepMenge(menge: number | null, einheit: string | null): string {
  if (menge === null || einheit === null) return "[Menge]";
  if (einheit === "kg" && menge < 1) return `${formatZahl(Math.round(menge * 1000), 0)} g`;
  if (einheit === "l" && menge < 1) return `${formatZahl(Math.round(menge * 100) / 10, 1)} dl`;
  if (einheit === "Stk") return `${formatZahl(Math.ceil(menge - 1e-9), 0)} Stk`;
  return `${formatZahl(menge, 2)} ${einheit}`;
}

/** Stand der Produktion als Marke; Zusatzbedarf oder Offenes ist nie «kritisch» (Toleranz statt Warnung). */
export function mepStand(stand: string | null): { text: string; pill: "ok" | "info" | "neutral" } {
  switch (stand) {
    case "produziert":
      return { text: "Produziert", pill: "ok" };
    case "teilweise":
      return { text: "Teilweise", pill: "info" };
    case "offen":
      return { text: "Offen", pill: "neutral" };
    case "vor_ort":
      return { text: "Vor Ort", pill: "neutral" };
    case "zukauf":
      return { text: "Zukauf", pill: "info" };
    case "lager":
      return { text: "Ab Lager", pill: "info" };
    default:
      return { text: "–", pill: "neutral" };
  }
}

/** Kopf-Felder der Mep-Liste in der Reihenfolge des MEP-Sheets. */
export type MepKopf = {
  abfahrt: string | null;
  eintreffen: string | null;
  ablauf: string | null;
  koeche: string | null;
  kuechenleitung: string | null;
  allergien: string | null;
  personalessen: string | null;
  wichtig: string | null;
};
export const MEP_KOPF: { feld: keyof MepKopf; label: string; lang?: boolean }[] = [
  { feld: "abfahrt", label: "Abfahrt" },
  { feld: "eintreffen", label: "Eintreffen" },
  { feld: "ablauf", label: "Zeiten" },
  { feld: "koeche", label: "Köche" },
  { feld: "kuechenleitung", label: "Küchenleitung" },
  { feld: "allergien", label: "Allergien" },
  { feld: "personalessen", label: "Personalessen" },
  { feld: "wichtig", label: "Wichtig", lang: true },
];
export const MEP_KOPF_SPALTEN = MEP_KOPF.map((k) => k.feld).join(", ");

/** «DW · 18.12. 09:12» für Notizen und Häkchen. */
export function mepWer(kuerzel: string | null, iso: string | null): string {
  if (!iso) return kuerzel ?? "";
  const t = new Intl.DateTimeFormat("de-CH", { timeZone: "Europe/Zurich", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
  return [kuerzel, t.replace(",", "")].filter(Boolean).join(" · ");
}
