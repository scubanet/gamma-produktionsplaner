// Auslastung der Produktion (Auftrag Dominik 01.01.2027): reicht die Küche an jedem Tag, vor allem beim Kühlen, und bleibt
// nichts übrig? Gerechnet wird in der Datenbank (Migration 20270101193000_auslastung); hier nur Texte, Farben und Filter.
import type { Database } from "./database.types";
import { formatDatum, formatZahl } from "./format";

type Views = Database["public"]["Views"];
export type Tag = Views["produktion_auslastung_heute"]["Row"];
export type Vorschlag = Views["produktion_vorschlag_heute"]["Row"];
export type Deckung = Views["produktion_deckung_heute"]["Row"];
export type Frei = Views["lager_frei_heute"]["Row"];
export type Pruefung = Views["rezept_pruefung_heute"]["Row"];
export type Kuehlgeraet = Database["public"]["Tables"]["kuehlgeraet"]["Row"];
export type Team = Database["public"]["Tables"]["team_rahmen"]["Row"];

export const KUEHLWEGE: { value: string; label: string }[] = [
  { value: "blast_kuehlen", label: "Blastfreezer: heiss auf 5 °C" },
  { value: "blast_kuehlen_frosten", label: "Blastfreezer: heiss bis gefroren" },
  { value: "blast_frosten", label: "Blastfreezer: kalt bis gefroren" },
  { value: "eiswasser", label: "Hot-Fill, Eiswasser" },
  { value: "keiner", label: "kein Kühlen nötig" },
];
export const kuehlwegLabel = (w: string | null) => KUEHLWEGE.find((x) => x.value === w)?.label ?? "[Kühlweg]";

/** Zu viel an einem Tag ist kein Fehler: «info», wo Leute helfen; «warn», wo die Ware nicht rechtzeitig kalt wird (HACCP). */
export function standPill(t: Pick<Tag, "stand" | "engpass">): { status: "ok" | "info" | "warn" | "neutral"; text: string } {
  if (t.stand === "luft") return { status: "ok", text: "Platz" };
  if (t.stand === "voll") return { status: "info", text: "Voll" };
  if (t.stand === "darueber") {
    if (t.engpass === "kuehlen") return { status: "warn", text: "Zu viel für die Blastfreezer" };
    if (t.engpass === "eiswasser") return { status: "warn", text: "Zu viel fürs Eiswasser" };
    return { status: "info", text: "Mehr als ein starker Tag" };
  }
  return { status: "neutral", text: "[Richtwert]" };
}

/** «8 Leute (2 mehr als das feste Team)»; reicht auch das grösste Team nicht, steht die nötige Zahl dabei. */
export function leuteText(t: Pick<Tag, "leute" | "leute_noetig">, team: Pick<Team, "fest" | "hoechstens"> | null): string {
  if (t.leute === null) return "[Leute]";
  const noetig = Math.ceil(t.leute_noetig ?? 0);
  if (team && noetig > team.hoechstens) return `${t.leute} Leute, gebraucht ${noetig}`;
  const mehr = team ? t.leute - team.fest : 0;
  return mehr > 0 ? `${t.leute} Leute (+${mehr} Freelancer)` : `${t.leute} Leute`;
}

/** Vorschläge eines Tages, Küche und Patisserie nach Wahl. */
export const amTag = (liste: Vorschlag[], tag: string | null) => liste.filter((v) => v.tag === tag);

/** Zeilen für «Einplanen»: eine Lagerproduktion pro Vorschlag. Ohne Komponente oder Menge lässt sich nichts einplanen. */
export function einplanZeilen(liste: Vorschlag[]): { komponente_id: string; tag: string; menge: number; einheit: string }[] {
  return liste.flatMap((v) => (v.komponente_id && v.tag && v.menge && v.einheit ? [{ komponente_id: v.komponente_id, tag: v.tag, menge: v.menge, einheit: v.einheit }] : []));
}

export const mengeKurz = (menge: number | null, einheit: string | null) => (menge === null || !einheit ? "[Menge]" : `${formatZahl(menge, einheit === "Stk" ? 0 : 1)} ${einheit}`);

export const FREI_ART: Record<string, { status: "info" | "warn" | "neutral"; text: string }> = {
  abgelaufen: { status: "warn", text: "Abgelaufen" },
  lager: { status: "neutral", text: "An Lager" },
  eingeplant: { status: "info", text: "Zu viel eingeplant" },
};

/** Zuerst, was sich noch verhindern lässt (eingeplant), dann nach Ablauf. */
export function freiSortieren(liste: Frei[]): Frei[] {
  const rang = (f: Frei) => (f.art === "eingeplant" ? 0 : 1);
  return [...liste].sort((a, b) => rang(a) - rang(b) || (a.verbrauchen_bis ?? "9999").localeCompare(b.verbrauchen_bis ?? "9999") || (a.produkt ?? "").localeCompare(b.produkt ?? "", "de-CH"));
}

export const PRUEF_STAND: Record<string, { status: "ok" | "info" | "warn"; text: string; rang: number }> = {
  ohne_rezept: { status: "warn", text: "Kein Rezept", rang: 0 },
  neu: { status: "warn", text: "Noch nie produziert", rang: 1 },
  entwurf: { status: "info", text: "Rezept ist Entwurf", rang: 2 },
  geprueft: { status: "ok", text: "Geprüft", rang: 3 },
};

export function pruefungSortieren(liste: Pruefung[]): Pruefung[] {
  const rang = (p: Pruefung) => PRUEF_STAND[p.stand ?? ""]?.rang ?? 9;
  return [...liste].sort((a, b) => rang(a) - rang(b) || (a.produzieren_bis ?? "9999").localeCompare(b.produzieren_bis ?? "9999") || (a.produkt ?? "").localeCompare(b.produkt ?? "", "de-CH"));
}

export const fensterText = (v: Pick<Vorschlag, "fruehestens" | "spaetestens">) => (v.fruehestens === v.spaetestens ? `nur ${formatDatum(v.spaetestens)}` : `${formatDatum(v.fruehestens)} bis ${formatDatum(v.spaetestens)}`);
