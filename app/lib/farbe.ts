// Farben nach Bedeutung (Design System 0.55): hier steht, welche Farbe zu welchem Wert gehört. Die Farbwerte selbst liegen in den Tokens.

export type Ton = "ok" | "info" | "warn" | "critical";

/** Antwort der Datenbank («gruen», «gelb», «rot») als Ton der Hinweis-Box. */
export function tonVon(farbe: string | null | undefined): Ton {
  return farbe === "gruen" ? "ok" : farbe === "rot" ? "critical" : "warn";
}

/** Aufgabe im Leitstand: nichts offen grün, sonst gelb; ohne Zahl (lädt, nicht geladen) keine Farbe. */
export const offenTon = (offen: number | null | undefined): "ok" | "warn" | undefined =>
  offen === null || offen === undefined ? undefined : offen > 0 ? "warn" : "ok";

export type Lagerart = "tk" | "kuehl" | "trocken";

/** Lagerart eines Textteils: «TK», «TK −18 °C», «0–2 °C», «Gekühlt», «Economat»; alles andere (SV, SF, «21 Tage») null. */
export function lagerartVon(text: string): Lagerart | null {
  const t = text.trim().toLowerCase();
  if (/^tk\b/.test(t)) return "tk";
  if (/^0\s*[–-]\s*2\s*°/.test(t) || t.startsWith("gekühlt")) return "kuehl";
  return t === "economat" ? "trocken" : null;
}

/** «SF · SV · 0–2 °C, TK» in Teile mit Trennzeichen davor, damit der Text unverändert bleibt und nur die Lagerart Farbe trägt. */
export function lagerTeile(text: string): { trenner: string; text: string; art: Lagerart | null }[] {
  const stuecke = text.split(/( · |, )/);
  const teile: { trenner: string; text: string; art: Lagerart | null }[] = [];
  for (let i = 0; i < stuecke.length; i += 2) teile.push({ trenner: i ? stuecke[i - 1] : "", text: stuecke[i], art: lagerartVon(stuecke[i]) });
  return teile;
}
