// Neuer Ablauf beim Packen (Freigabe Dominik 30.12.2026): Lieferung → Kiste oder direkt auf den Rollwagen → Packliste.
// Gerechnet wird in der Datenbank (lieferung_positionen, lieferung_kiste); hier nur Texte und Reihenfolge.
import { formatMengeLesbar, formatZahl } from "./format";
import type { Database } from "./database.types";

type V = Database["public"]["Views"];
export type Lieferkiste = V["lieferung_kiste"]["Row"];
export type Inhalt = V["lieferung_inhalt"]["Row"];
export type Auswahl = V["lieferung_auswahl"]["Row"];
export type Summe = V["lieferung_summe"]["Row"];
export type Lieferposition = Database["public"]["Functions"]["lieferung_positionen"]["Returns"][number];
export type Antwort = { ergebnis: string; farbe: "gruen" | "gelb" | "rot"; meldung: string; kiste_id?: string; beutel?: number | null; menge?: number | null };

export const lagerungText = (l: string | null | undefined): string => (l === "tk" ? "TK" : l === "gekuehlt" ? "Gekühlt" : "");

/** «31.5 kg», fehlende Tara und fehlendes Stückgewicht als Platzhalter, nie geschätzt. */
export function gesamtgewicht(k: { gesamt_kg: number | null; tara_fehlt?: boolean | null; ohne_tara?: number | null; ohne_gewicht?: number | null; art?: string | null }): string {
  const was = k.art === "palette" ? "Palette" : k.art === "rollwagen" ? "Wagen" : k.art ? "Kiste" : `${formatZahl(k.ohne_tara ?? 0)}×`;
  return [`${formatZahl(k.gesamt_kg ?? 0, 1)} kg`, k.tara_fehlt || (k.ohne_tara ?? 0) > 0 ? `+ ${was} [Tara]` : "", (k.ohne_gewicht ?? 0) > 0 ? "+ Stückware [Gewicht]" : ""].filter(Boolean).join(" ");
}

export const inhaltText = (i: Pick<Inhalt, "beutel" | "menge" | "einheit">): string =>
  [formatMengeLesbar(i.menge, i.einheit), i.beutel ? `${formatZahl(i.beutel)} Beutel` : ""].filter(Boolean).join(" · ");

/** Kleine Fehlmenge: gilt in der Datenbank als gepackt (packen_toleranz), die App warnt. */
export const fehltWenig = (p: Pick<Lieferposition, "zaehlt" | "erledigt" | "soll" | "ist">): boolean => p.zaehlt && p.erledigt && p.soll !== null && p.ist > 0 && p.ist < p.soll;

/** Zeile unter dem Produkt: Bedarf, was schon gepackt ist und was im Lager fehlt. */
export function positionText(p: Pick<Lieferposition, "erledigt" | "zaehlt" | "art" | "soll" | "ist" | "einheit" | "lager_beutel" | "lager_fehlt">): string {
  return [
    p.soll === null ? "[Menge] im Bedarf" : `${formatMengeLesbar(p.soll, p.einheit)} nötig`,
    p.ist > 0 ? `${formatMengeLesbar(p.ist, p.einheit)} gepackt` : "",
    fehltWenig(p) ? `${formatMengeLesbar(p.soll - p.ist, p.einheit)} weniger als nötig` : "",
    p.art === "beutel" ? `${formatZahl(p.lager_beutel)} Beutel im Lager` : "ohne Etikett",
    p.lager_fehlt > 0 && !p.erledigt ? `${formatMengeLesbar(p.lager_fehlt, p.einheit)} fehlen im Lager` : "",
  ].filter(Boolean).join(" · ");
}

export type Gruppe = { name: string; zeilen: Lieferposition[] };

/** Offene Positionen nach Lagerort in der Reihenfolge der Datenbank; passend zur Kiste (TK oder gekühlt) zuerst. */
export function offeneGruppen(positionen: Lieferposition[], lagerung?: string | null): Gruppe[] {
  const gruppen = new Map<string, Lieferposition[]>();
  for (const p of positionen) if (p.zaehlt && !p.erledigt) gruppen.set(p.abteilung, [...(gruppen.get(p.abteilung) ?? []), p]);
  const liste = [...gruppen].map(([name, zeilen]) => ({ name, zeilen }));
  if (lagerung !== "tk" && lagerung !== "gekuehlt") return liste;
  const passt = (g: Gruppe) => g.zeilen.some((z) => z.tk === (lagerung === "tk"));
  return [...liste.filter(passt), ...liste.filter((g) => !passt(g))];
}

/** Küche und Patisserie (samt Desserts) getrennt, Reihenfolge bleibt. */
export function patisserieTeilen(positionen: Lieferposition[], ist: (p: Lieferposition) => boolean): [Lieferposition[], Lieferposition[]] {
  return [positionen.filter((p) => !ist(p)), positionen.filter(ist)];
}

/** Eingabe einer Menge oder Anzahl; Komma und Punkt gelten. Leer oder ungültig: null. */
export function zahlLesen(text: string, ganz = false): number | null {
  const t = text.trim().replace(",", ".");
  if (!(ganz ? /^\d{1,5}$/ : /^\d{1,5}(\.\d{1,3})?$/).test(t)) return null;
  return Number(t);
}

export type EmpfangInhalt = { name: string; menge: number; einheit: string; beutel: number | null };
export type EmpfangKiste = { nummer: number; code: string; titel: string; lagerung: string | null; gewicht_kg: number; fehlt: boolean; inhalt: EmpfangInhalt[] };
export type EmpfangLos = EmpfangInhalt & { position: string; tk: boolean; gewicht_kg: number | null; fehlt: boolean };
export type Empfang = {
  titel: string; ort: string | null; datum: string; gesamt_kg: number; tara_fehlt: boolean; tk_kg: number | null; gekuehlt_kg: number | null;
  empfangen_am: string | null; empfangen_von: string | null; kisten: EmpfangKiste[]; lose: EmpfangLos[];
};

/** Schlüssel aus der Adresse …/empfang/#<schlüssel>; er steht hinter #, damit er nicht in Server-Protokollen landet. */
export function empfangSchluessel(hash: string): string | null {
  const t = hash.replace(/^#/, "").trim().toLowerCase();
  return /^[0-9a-f]{32}$/.test(t) ? t : null;
}

const EINZAHL = (n: number, eins: string, viele: string) => `${formatZahl(n)} ${n === 1 ? eins : viele}`;

/** Text des grossen Knopfs: «Alle 5 Kisten da», «4 von 5 Kisten da»; lose Ware zählt als Positionen. */
export function empfangKnopf(e: Pick<Empfang, "kisten" | "lose">, fehlt: Set<string>): string {
  const total = e.kisten.length + e.lose.length;
  const da = total - e.kisten.filter((k) => fehlt.has(k.code)).length - e.lose.filter((l) => fehlt.has(l.position)).length;
  const [eins, viele] = !e.lose.length ? ["Kiste", "Kisten"] : !e.kisten.length ? ["Position", "Positionen"] : ["Teil", "Teilen"];
  if (da === total) return total === 1 ? `1 ${eins} da` : `Alle ${formatZahl(total)} ${viele === "Teilen" ? "Teile" : viele} da`;
  return `${formatZahl(da)} von ${EINZAHL(total, eins, viele)} da`;
}

const klein = (t: string) => t.toLocaleLowerCase("de-CH");

/** «Wo ist was?»: Kisten und lose Ware, deren Inhalt den Suchtext enthält. */
export function empfangSuche(e: Pick<Empfang, "kisten" | "lose">, suche: string): Pick<Empfang, "kisten" | "lose"> {
  const s = klein(suche.trim());
  if (!s) return { kisten: e.kisten, lose: e.lose };
  return { kisten: e.kisten.filter((k) => String(k.nummer) === s || k.inhalt.some((i) => klein(i.name).includes(s))), lose: e.lose.filter((l) => klein(l.name).includes(s)) };
}
