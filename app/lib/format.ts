// Anzeigeformate nach README des Design Systems: 2.40 kg, 14.11.2026, Tausender mit Apostroph.
// Nur Formatierung, keine Berechnung: Mengen kommen fertig aus der Datenbank.

/**
 * Zahl nach de-CH. Das Tausenderzeichen hängt sonst vom Browser ab (' oder ’, je nach Version);
 * hier immer der typografische Apostroph, damit Anzeige, Druck und Tests überall gleich sind.
 */
export function zahlDeCh(wert: number, optionen: Intl.NumberFormatOptions = {}): string {
  return new Intl.NumberFormat("de-CH", optionen).format(wert).replace(/'/g, "’");
}

export function formatZahl(wert: number, stellen = 0): string {
  return zahlDeCh(wert, { minimumFractionDigits: stellen, maximumFractionDigits: stellen });
}

/** Menge mit Einheit: kg und l mit 2 Stellen, Stk ganzzahlig. */
export function formatMenge(wert: number | null, einheit: string | null): string {
  if (wert === null || einheit === null) return "[Menge]";
  return `${formatZahl(wert, einheit === "Stk" ? 0 : 2)} ${einheit}`;
}

/**
 * Menge zum Lesen in der Küche (Wunsch Dominik 13.12.2026: «Kilo und Gramm oder Liter»), wie menge_lesbar() in der Datenbank:
 * unter 1 kg in g («450 g»), unter 1 l in dl («4.5 dl»), sonst kg bzw. l mit 2 Stellen; Stück ganzzahlig.
 */
export function formatMengeLesbar(wert: number | null, einheit: string | null): string {
  if (wert === null || einheit === null) return "[Menge]";
  const b = Math.abs(wert);
  if (einheit === "kg" && b < 1) return `${zahlDeCh(wert * 1000, { maximumFractionDigits: b < 0.01 ? 1 : 0 })} g`;
  if (einheit === "l" && b < 1) return `${zahlDeCh(wert * 10, { maximumFractionDigits: b < 0.1 ? 2 : 1 })} dl`;
  if (einheit === "g" && b >= 1000) return `${formatZahl(wert / 1000, 2)} kg`;
  if (einheit === "ml" && b >= 1000) return `${formatZahl(wert / 1000, 2)} l`;
  if (einheit === "g" || einheit === "ml") return `${formatZahl(Math.round(wert))} ${einheit}`;
  return formatMenge(wert, einheit);
}

/**
 * Menge einer Welle: ganz bekannt, sonst der bekannte Teil plus Platzhalter («60.50 kg + [Menge]»), wenn einzelne Services
 * noch keine Menge haben (wellen_vorschlag.menge_bekannt).
 */
export function formatWellenMenge(menge: number | null, bekannt: number | null | undefined, einheit: string | null): string {
  if (menge !== null || !bekannt) return formatMengeLesbar(menge, einheit);
  return `${formatMengeLesbar(bekannt, einheit)} + [Menge]`;
}

/** ISO-Datum (JJJJ-MM-TT) als TT.MM.JJJJ. */
export function formatDatum(iso: string | null): string {
  if (!iso) return "–";
  const [j, m, t] = iso.split("-");
  return `${t}.${m}.${j}`;
}

/** Gezählte Zahl ohne unnötige Nullen: «38», «2.5». */
export function formatGezaehlt(wert: number | null): string {
  return wert === null ? "[Menge]" : zahlDeCh(wert, { maximumFractionDigits: 3 });
}

/** Zeitraum ohne Wiederholung: «26.–31.12.2026», «30.12.2026–02.01.2027», eintägig nur das Datum. */
export function formatZeitraum(von: string | null, bis: string | null): string {
  if (!von || !bis || bis === von) return formatDatum(von);
  const [j, m, t] = von.split("-");
  const [bj, bm] = bis.split("-");
  const start = j !== bj ? formatDatum(von) : m !== bm ? `${t}.${m}.` : `${t}.`;
  return `${start}–${formatDatum(bis)}`;
}

/** Anteil 0.6 → «60 %». */
export function formatAnteil(anteil: number): string {
  return `${formatZahl(anteil * 100, Number.isInteger(anteil * 100) ? 0 : 1)} %`;
}

/** Menge pro Gast ohne überflüssige Nullen: 120.000 → «120 g», 7.5 → «7.5 g». */
export function formatProGast(menge: number, einheit: string): string {
  return `${zahlDeCh(menge, { maximumFractionDigits: 3 })} ${einheit}`;
}

/**
 * Gramm wie in der Rezeptkarte: ab 1000 g in kg (2 Stellen), unter 10 g mit 1 Stelle, unter 1 g mit 2 Stellen,
 * sonst ganze Gramm. Eine Menge über 0 wird nie als «0 g» gezeigt.
 */
export function formatGramm(g: number | null): string {
  if (g === null) return "[Menge]";
  if (g >= 1000) return `${formatZahl(g / 1000, 2)} kg`;
  if (g > 0 && g < 0.01) return "< 0.01 g";
  if (g < 10) return `${zahlDeCh(g, { maximumFractionDigits: g < 1 ? 2 : 1 })} g`;
  return `${formatZahl(Math.round(g))} g`;
}

/** Minuten als «1 h 30 min» oder «45 min». */
export function formatMinuten(min: number | null): string {
  if (min === null) return "–";
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** Skalierungs-Prozent: ab 10 ganz, ab 1 mit 1 Stelle, darunter 2 Stellen. */
export function formatProzent(p: number | null): string {
  if (p === null) return "";
  const stellen = p >= 10 ? 0 : p >= 1 ? 1 : 2;
  return `${zahlDeCh(p, { maximumFractionDigits: stellen })} %`;
}
