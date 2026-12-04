// Rezeptbibliothek: Daten aus rezept, zutatengruppe, schritt und den Skalierungsfunktionen
// rezept_faktor / rezept_zutaten_skaliert / rezept_komponenten_skaliert. Die App rechnet nicht.
import type { Database } from "./database.types";
import { formatDatum, formatGramm, formatMinuten, formatProzent, formatZahl, zahlDeCh } from "./format";

type Fn = Database["public"]["Functions"];
export type Rezept = Pick<
  Database["public"]["Tables"]["rezept"]["Row"],
  | "id" | "slug" | "typ" | "name" | "untertitel" | "kategorie" | "quelle" | "basis_portionen" | "portion_g" | "ergibt_g" | "status"
  | "ergibt_annahme" | "portionen_annahme" | "chargengroesse" | "besonderes" | "geaendert_am"
>;
export type ZutatRoh = Pick<
  Database["public"]["Tables"]["zutat"]["Row"],
  "id" | "gruppe_id" | "bezeichnung" | "menge_g" | "annahme" | "notiz" | "ist_basis" | "reihenfolge"
>;
export type Punkt = { id: string; text: string };
export type Gruppe = Pick<Database["public"]["Tables"]["zutatengruppe"]["Row"], "id" | "titel" | "reihenfolge">;
export type Schritt = Pick<
  Database["public"]["Tables"]["schritt"]["Row"],
  "id" | "gruppe_id" | "text" | "reihenfolge" | "temperatur_c" | "aktiv_min" | "unbeaufsichtigt_min" | "haccp" | "annahme"
> & { geraet: { name: string } | null };
/** Backform oder Blech eines Rezepts (rezept_backform): wie viele Portionen bzw. Chargen eine Form ergibt. */
export type Backform = Pick<
  Database["public"]["Tables"]["rezept_backform"]["Row"],
  "id" | "name" | "laenge_mm" | "breite_mm" | "hoehe_mm" | "portionen" | "herleitung" | "annahme" | "reihenfolge"
>;
export type Zutat = Fn["rezept_zutaten_skaliert"]["Returns"][number];
export type Faktor = Fn["rezept_faktor"]["Returns"][number];
export type KomponenteSkaliert = Fn["rezept_komponenten_skaliert"]["Returns"][number];

export const istGericht = (r: Pick<Rezept, "typ">) => r.typ === "gericht";

/**
 * Voreinstellungen wie im Mockup: Gericht ×1, ×5, ×12, ×30 der Basisportionen; Komponente 1, 2, 5, 10 Chargen.
 * Dazu je Backform des Rezepts «1 Blech …» mit den Portionen (bzw. Chargen) einer Form.
 */
export function voreinstellungen(r: Rezept, backformen: Backform[] = []): { wert: number; label: string }[] {
  let basis: { wert: number; label: string }[];
  if (istGericht(r)) {
    const b = r.basis_portionen ?? 0;
    if (b <= 0) return [];
    basis = [1, 5, 12, 30].map((f) => ({ wert: f * b, label: `${formatZahl(f * b)} P` }));
  } else {
    basis = [1, 2, 5, 10].map((c) => ({ wert: c, label: `× ${c}` }));
  }
  const formen = [...backformen]
    .sort((a, b) => a.reihenfolge - b.reihenfolge || a.name.localeCompare(b.name, "de-CH"))
    .map((f) => ({ wert: Number(f.portionen), label: `1 ${f.name}` }))
    .filter((f, i, alle) => !basis.some((p) => p.wert === f.wert) && alle.findIndex((x) => x.wert === f.wert) === i);
  return [...basis, ...formen];
}

/** Backform, deren Portionen dem gewählten Wert entsprechen (für Hinweis und Herleitung beim Ergibt). */
export function backformZuWert(backformen: Backform[], wert: number | null): Backform | null {
  if (wert === null) return null;
  return backformen.find((f) => Number(f.portionen) === wert) ?? null;
}

/** Zeile zur Backform: «1 Blech GN 1/1 (530 × 325 × 40 mm) = 19.2 Portionen». */
export function backformText(r: Pick<Rezept, "typ">, f: Backform): string {
  const masse = [f.laenge_mm, f.breite_mm, f.hoehe_mm].every((m) => m !== null) ? ` (${f.laenge_mm} × ${f.breite_mm} × ${f.hoehe_mm} mm)` : "";
  return `1 ${f.name}${masse} = ${mengeWahlText(r, Number(f.portionen))}`;
}

/** Eingabe für Portionen (ganz) bzw. Chargen (bis 2 Stellen) prüfen; null = ungültig. */
export function wertAusEingabe(text: string, gericht: boolean): number | null {
  const t = text.trim().replace(",", ".");
  const ok = gericht ? /^\d+$/.test(t) : /^\d+(\.\d{1,2})?$/.test(t);
  if (!ok) return null;
  const w = Number(t);
  return w > 0 && w <= 100000 ? w : null;
}

/** Annahme bei der Basis des Rezepts: Portionen (Gericht) bzw. Ergibt-Menge einer Charge (Komponente). */
export function basisAnnahme(r: Rezept): boolean {
  return istGericht(r) ? r.portionen_annahme : r.ergibt_annahme;
}

export function ergibtText(r: Rezept, f: Faktor | null): { text: string; sub: string; annahme: boolean } {
  const annahme = basisAnnahme(r);
  const hinweis = annahme ? (istGericht(r) ? " · Portionen angenommen, siehe offene Punkte" : " · Ergibt-Menge angenommen, siehe offene Punkte") : "";
  if (!f) return { text: "[Menge]", sub: istGericht(r) ? "Basisportionen fehlen im Rezept" : "Ergibt-Menge fehlt im Rezept", annahme };
  if (istGericht(r)) {
    const portion = r.portion_g === null ? "[Portion]" : formatGramm(r.portion_g);
    return { text: `${zahlDeCh(f.portionen, { maximumFractionDigits: 2 })} Portionen à ${portion}`, sub: `gesamt ${formatGramm(f.ergibt_g)} · ${f.herleitung}${hinweis}`, annahme };
  }
  return { text: formatGramm(f.ergibt_g), sub: `${f.herleitung}${hinweis}`, annahme };
}

export type Chip = { kind: "neutral" | "temp" | "aktiv" | "unbeaufsichtigt" | "haccp"; text: string };

export function schrittChips(s: Schritt): Chip[] {
  const c: Chip[] = [];
  if (s.geraet) c.push({ kind: "neutral", text: s.geraet.name });
  if (s.temperatur_c !== null) c.push({ kind: "temp", text: `${formatZahl(s.temperatur_c)} °C` });
  if (s.aktiv_min) c.push({ kind: "aktiv", text: `${formatMinuten(s.aktiv_min)} aktiv` });
  if (s.unbeaufsichtigt_min) c.push({ kind: "unbeaufsichtigt", text: `${formatMinuten(s.unbeaufsichtigt_min)} unbeaufsichtigt` });
  if (s.haccp) c.push({ kind: "haccp", text: `HACCP ${s.haccp}` });
  return c;
}

export type GruppeAnzeige = {
  id: string;
  titel: string | null;
  zutaten: { id: string; name: string; menge: string; prozent: string; notiz: string; basis: boolean; annahme: boolean }[];
  schritte: { id: string; text: string; annahme: boolean; chips: Chip[] }[];
};

/** Gruppen mit skalierten Zutaten und Schritten, in der Reihenfolge des Rezepts. */
export function gruppenAnzeige(gruppen: Gruppe[], zutaten: Zutat[], schritte: Schritt[], faktor: number | null): GruppeAnzeige[] {
  const nach = <T,>(a: T[], key: (x: T) => number | null) => [...a].sort((x, y) => (key(x) ?? 0) - (key(y) ?? 0));
  return nach(gruppen, (g) => g.reihenfolge).map((g) => ({
    id: g.id,
    titel: g.titel,
    zutaten: nach(zutaten.filter((z) => z.gruppe_id === g.id), (z) => z.reihenfolge).map((z) => ({
      id: z.id,
      name: z.bezeichnung,
      menge: formatGramm(z.menge_g),
      prozent: formatProzent(z.skal_pct),
      // Herleitung der skalierten Menge: Basismenge aus dem Rezept, sobald skaliert wird.
      notiz: [z.notiz, faktor !== null && faktor !== 1 ? `Basis ${formatGramm(z.menge_basis_g)}` : null].filter(Boolean).join(" · "),
      basis: !!z.ist_basis,
      annahme: !!z.annahme,
    })),
    schritte: nach(schritte.filter((s) => s.gruppe_id === g.id), (s) => s.reihenfolge).map((s) => ({
      id: s.id,
      text: s.text,
      annahme: !!s.annahme,
      chips: schrittChips(s),
    })),
  }));
}

export function geraete(schritte: Schritt[]): string[] {
  return [...new Set(schritte.map((s) => s.geraet?.name).filter((x): x is string => !!x))];
}

export function basisZutat(zutaten: Zutat[]): string {
  return zutaten.find((z) => z.ist_basis)?.bezeichnung ?? "[Basiszutat]";
}

export function listenSub(r: Rezept): string {
  const art = r.kategorie ?? (istGericht(r) ? "Gericht" : "Komponente");
  if (istGericht(r)) return `${art} · ${r.basis_portionen ?? "[Portionen]"} Portionen`;
  return `${art} · Charge ${r.ergibt_g === null ? "[Menge]" : formatGramm(r.ergibt_g)}`;
}

/** «Besonders zu beachten» (Notizen aus dem Import): eine Zeile pro Absatz. */
export function besonderesZeilen(text: string | null): string[] {
  return (text ?? "").split("\n").map((z) => z.trim()).filter(Boolean);
}

// Freigabe (Migration 32): Entwurf → Geprüft → Freigegeben. Gesetzt wird der Status in der Datenbank (rezept_status_setzen).
export const FREIGEGEBEN = "freigegeben";
const STATUS_TEXT: Record<string, string> = { entwurf: "Entwurf", geprueft: "Geprüft", freigegeben: "Freigegeben" };

export const statusText = (status: string | null | undefined): string => STATUS_TEXT[status ?? ""] ?? "[Status]";
export const statusPill = (status: string | null | undefined): "ok" | "info" | "warn" => (status === FREIGEGEBEN ? "ok" : status === "geprueft" ? "info" : "warn");

/** Ein Rezept, das es gibt, aber nicht freigegeben ist: seine Werte gelten wie Annahmen. Ohne Rezept (null) nichts zu kennzeichnen. */
export const nichtFreigegeben = (status: string | null | undefined): boolean => !!status && status !== FREIGEGEBEN;

/** Knöpfe zum Status: «Geprüft» für alle; freigeben und eine Freigabe zurücknehmen nur für Admins (die Datenbank prüft es nochmals). */
export function statusSchritte(status: string | null | undefined, admin: boolean): { status: string; label: string }[] {
  const entwurf = { status: "entwurf", label: "Zurück auf Entwurf" };
  const freigeben = { status: FREIGEGEBEN, label: "Freigeben" };
  if (status === FREIGEGEBEN) return admin ? [entwurf] : [];
  if (status === "geprueft") return admin ? [freigeben, entwurf] : [entwurf];
  return admin ? [{ status: "geprueft", label: "Geprüft" }, freigeben] : [{ status: "geprueft", label: "Geprüft" }];
}

export const STATUS_ALLE = "alle";
/** «Nicht freigegeben»: Entwurf und Geprüft zusammen, das Gegenstück zur Zahl «freigegeben» im Leitstand. */
export const STATUS_OFFEN = "offen";
export const STATUS_FILTER = [{ value: STATUS_ALLE, label: "Alle" }, { value: STATUS_OFFEN, label: "Nicht freigegeben" }, ...Object.entries(STATUS_TEXT).map(([value, label]) => ({ value, label }))];
export const nachStatus = <R extends Pick<Rezept, "status">>(rezepte: R[], status: string): R[] => (status === STATUS_ALLE ? rezepte : rezepte.filter((r) => (status === STATUS_OFFEN ? r.status !== FREIGEGEBEN : r.status === status)));

/** Gewählte Menge in Worten: «40 Portionen» beim Gericht, «1 Charge» / «1.5 Chargen» bei der Komponente. */
export function mengeWahlText(r: Pick<Rezept, "typ">, wert: number): string {
  if (istGericht(r)) return `${zahlDeCh(wert, { maximumFractionDigits: 2 })} ${wert === 1 ? "Portion" : "Portionen"}`;
  return `${zahlDeCh(wert, { maximumFractionDigits: 2 })} ${wert === 1 ? "Charge" : "Chargen"}`;
}

/** Kopfzeile auf dem Ausdruck: gewählte Menge, Status und Druckdatum (heute als JJJJ-MM-TT). */
export function druckZeile(r: Pick<Rezept, "typ" | "status">, wert: number | null, heute: string): string {
  return [wert === null ? "[Menge]" : `Menge für ${mengeWahlText(r, wert)}`, `Status ${statusText(r.status)}`, `gedruckt am ${formatDatum(heute)}`].join(" · ");
}

/** Dokumenttitel beim Drucken; der Browser schlägt ihn als Dateinamen für das PDF vor. */
export function druckTitel(r: Pick<Rezept, "typ" | "name">, wert: number | null): string {
  return wert === null ? `Rezept ${r.name}` : `Rezept ${r.name} – ${mengeWahlText(r, wert)}`;
}
