import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// Wächter gegen still abgeschnittene Listen: Die Datenbank liefert pro Abfrage höchstens 1000 Zeilen.
// Tabellen und Views, die so gross sind oder es bald werden (Stand 12.12.2026), dürfen nur
// seitenweise (alleSeiten + range), begrenzt (limit, single, maybeSingle), als Zählung (head: true)
// oder schreibend abgefragt werden. Begründete Ausnahme: im Kommentar direkt davor «seiten: klein».
const GROSS = [
  "anlass_komponente_bedarf", "anlass_produktionsstand", "artikel", "artikel_mit_preis", "druckauftrag",
  "etikett_beutel", "inventur_beutel_stand", "inventur_liste", "inventur_position", "inventur_zaehlung", "gericht_katalog", "gericht_komponente", "gericht_warenkosten", "komponente",
  "komponente_pruefhinweis", "komponente_zuteilung", "lager_bedarf", "lager_bestand", "lager_einheit", "lager_zukauf",
  "lagerbewegung", "lagereinheit", "menuelinie_komponente", "planung_service_komponente", "preisliste",
  "produkt", "produktion_checkliste", "produktion_checkliste_anlass", "produktionsliste", "produktionsliste_anlass",
  "rezept_zeit", "service_gericht_bedarf", "vorausplanung_bedarf", "vorausplanung_gericht", "zutat",
];

const ERLAUBT = [".range(", ".limit(", ".single(", ".maybeSingle(", "head: true", ".update(", ".insert(", ".upsert(", ".delete(", '.eq("id"', '.in("id"'];

const WURZEL = join(__dirname, "..");

function dateien(ordner: string): string[] {
  return readdirSync(ordner).flatMap((n) => {
    const p = join(ordner, n);
    if (statSync(p).isDirectory()) return dateien(p);
    return /\.tsx?$/.test(n) && !n.endsWith(".d.ts") && n !== "database.types.ts" ? [p] : [];
  });
}

/** Die Abfragekette ab `.from("…")` bis zum Ende des Ausdrucks (Komma, Semikolon oder schliessende Klammer auf gleicher Ebene). */
export function kette(text: string, start: number): string {
  let tiefe = 0;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (c === "(" || c === "[" || c === "{") tiefe++;
    else if (c === ")" || c === "]" || c === "}") {
      if (tiefe === 0) return text.slice(start, i);
      tiefe--;
    } else if ((c === "," || c === ";") && tiefe === 0) return text.slice(start, i);
  }
  return text.slice(start);
}

function ungesichert(): string[] {
  const funde: string[] = [];
  for (const datei of ["app", "components", "lib"].flatMap((o) => dateien(join(WURZEL, o)))) {
    const text = readFileSync(datei, "utf8");
    for (const m of text.matchAll(/\.from\("([a-z_]+)"\)/g)) {
      if (!GROSS.includes(m[1])) continue;
      const k = kette(text, m.index);
      if (ERLAUBT.some((e) => k.includes(e))) continue;
      const davor = text.slice(Math.max(0, m.index - 300), m.index);
      if (davor.slice(davor.lastIndexOf("\n", davor.length - 2)).includes("seiten: klein") || /seiten: klein[^\n]*\n[^\n]*$/.test(davor)) continue;
      const zeile = text.slice(0, m.index).split("\n").length;
      funde.push(`${relative(WURZEL, datei)}:${zeile} ${m[1]}`);
    }
  }
  return funde;
}

describe("Wächter: grosse Listen seitenweise laden", () => {
  it("findet das Ende einer Abfragekette", () => {
    const t = 'f(supabase.from("zutat").select("*").range(0, 9), x)';
    expect(kette(t, t.indexOf(".from"))).toBe('.from("zutat").select("*").range(0, 9)');
  });

  it("keine Abfrage auf grosse Tabellen ohne Seiten oder Grenze", () => {
    expect(ungesichert()).toEqual([]);
  });
});
