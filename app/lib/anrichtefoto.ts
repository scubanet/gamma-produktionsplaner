// Anrichtefotos (Wunsch Dominik 08.12.2026): Fotos der angerichteten Gerichte pro Anlass. Ein Foto hängt am
// Katalog-Gericht und erscheint darum bei jedem Anlass mit diesem Gericht (Tasting → echter Anlass). Ein eigenes
// Gericht ohne Katalog hat seine Fotos an der Zeile der Menülinie. Tabelle gericht_foto, Bucket gericht-foto.

export const FOTO_BUCKET = "gericht-foto";
/** Längere Seite nach dem Verkleinern: scharf genug auf dem iPad, klein genug fürs Hochladen in der Küche. */
export const FOTO_MAX_PX = 1600;

export type AnrichteGericht = { id: string; gericht_id: string | null; bezeichnung: string; gang: string; reihenfolge: number; linieReihenfolge: number };
export type AnrichteFoto = { id: string; gericht_id: string | null; linie_gericht_id: string | null; anlass_id: string | null; pfad: string; bemerkung: string | null; erstellt_am: string };

/** Schlüssel eines Gerichts: das Katalog-Gericht, sonst die Zeile der Menülinie (eigenes Gericht). */
export const gerichtSchluessel = (g: { id: string; gericht_id: string | null }) => g.gericht_id ?? `linie:${g.id}`;
export const fotoSchluessel = (f: { gericht_id: string | null; linie_gericht_id: string | null }) =>
  f.gericht_id ?? (f.linie_gericht_id ? `linie:${f.linie_gericht_id}` : "");

/**
 * Gerichte des Anlasses einmal pro Gericht (steht dasselbe Gericht in mehreren Menülinien, nur einmal), nach Gang
 * gruppiert in der Reihenfolge des Menüs.
 */
export function anrichteGruppen(gerichte: AnrichteGericht[]): { gang: string; gerichte: AnrichteGericht[] }[] {
  const sortiert = [...gerichte].sort((a, b) => a.linieReihenfolge - b.linieReihenfolge || a.reihenfolge - b.reihenfolge);
  const gesehen = new Set<string>();
  const gruppen = new Map<string, AnrichteGericht[]>();
  for (const g of sortiert) {
    const k = gerichtSchluessel(g);
    if (gesehen.has(k)) continue;
    gesehen.add(k);
    const gang = g.gang || "Weitere";
    gruppen.set(gang, [...(gruppen.get(gang) ?? []), g]);
  }
  return [...gruppen].map(([gang, liste]) => ({ gang, gerichte: liste }));
}

/** Fotos pro Gericht-Schlüssel, neueste zuerst. */
export function fotosNachGericht(fotos: AnrichteFoto[]): Map<string, AnrichteFoto[]> {
  const m = new Map<string, AnrichteFoto[]>();
  for (const f of [...fotos].sort((a, b) => b.erstellt_am.localeCompare(a.erstellt_am))) {
    const k = fotoSchluessel(f);
    if (k) m.set(k, [...(m.get(k) ?? []), f]);
  }
  return m;
}

/** Zielgrösse beim Verkleinern: längere Seite höchstens max, nie vergrössern. */
export function zielMasse(breite: number, hoehe: number, max = FOTO_MAX_PX): { breite: number; hoehe: number } {
  const f = Math.min(1, max / Math.max(breite, hoehe, 1));
  return { breite: Math.max(1, Math.round(breite * f)), hoehe: Math.max(1, Math.round(hoehe * f)) };
}

/** Ablage im Bucket: Ordner pro Gericht, Dateiname zufällig. */
export const fotoPfad = (g: { id: string; gericht_id: string | null }, zufall: string) =>
  `${g.gericht_id ?? `eigen-${g.id}`}/${zufall}.jpg`;

/** Herkunft eines Fotos für die Anzeige, z. B. «Tasting UBS Switzerland AG, 08.12.2026». */
export function herkunft(f: AnrichteFoto, anlass: Map<string, string>): string {
  const a = f.anlass_id ? anlass.get(f.anlass_id) : undefined;
  const tag = new Date(f.erstellt_am).toLocaleDateString("de-CH", { timeZone: "Europe/Zurich", day: "2-digit", month: "2-digit", year: "numeric" });
  return a ? `${a}, ${tag}` : tag;
}

/** Foto im Browser verkleinern und als JPEG liefern. Das Bild-Element dreht Handyfotos nach den EXIF-Angaben richtig. */
export async function verkleinern(datei: File): Promise<Blob> {
  const url = URL.createObjectURL(datei);
  try {
    const bild = new Image();
    bild.src = url;
    await bild.decode();
    const { breite, hoehe } = zielMasse(bild.naturalWidth, bild.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = breite;
    canvas.height = hoehe;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Bild lässt sich nicht verkleinern.");
    ctx.drawImage(bild, 0, 0, breite, hoehe);
    return await new Promise<Blob>((ok, nein) => canvas.toBlob((b) => (b ? ok(b) : nein(new Error("Bild lässt sich nicht umwandeln."))), "image/jpeg", 0.82));
  } finally {
    URL.revokeObjectURL(url);
  }
}
