// Kürzel der Person am geteilten iPad (Durchsicht 04.12.2026, S6). Gilt bis Ende des Tages auf diesem Gerät, damit
// die nächste Schicht ihr eigenes Kürzel einträgt und nicht mit dem der Frühschicht abhakt.
const SPEICHER = "gamma.kuerzel";

export const KUERZEL_MAX = 6;

/** Gross, ohne Leerzeichen, höchstens 6 Zeichen; leer = kein Kürzel. */
export const kuerzelBereinigen = (roh: string) => roh.replace(/\s+/g, "").toUpperCase().slice(0, KUERZEL_MAX);

export function kuerzelLesen(heute: string): string {
  try {
    const g = JSON.parse(window.localStorage.getItem(SPEICHER) ?? "null") as { k?: string; tag?: string } | null;
    return g && g.tag === heute && typeof g.k === "string" ? g.k : "";
  } catch {
    return "";
  }
}

export function kuerzelMerken(k: string, heute: string) {
  try {
    if (k) window.localStorage.setItem(SPEICHER, JSON.stringify({ k, tag: heute }));
    else window.localStorage.removeItem(SPEICHER);
  } catch {
    // Ohne Speicher gilt das Kürzel bis zum Neuladen.
  }
}

export const KUERZEL_FEHLT = "Bitte zuerst oben dein Kürzel eintragen. Es steht dann bei jedem Häkchen.";
