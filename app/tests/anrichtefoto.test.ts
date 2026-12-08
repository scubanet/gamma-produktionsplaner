import { describe, expect, it } from "vitest";
import { anrichteGruppen, fotoPfad, fotosNachGericht, herkunft, zielMasse, type AnrichteFoto, type AnrichteGericht } from "../lib/anrichtefoto";

const g = (id: string, gericht_id: string | null, gang: string, reihenfolge: number, linieReihenfolge = 1): AnrichteGericht =>
  ({ id, gericht_id, bezeichnung: `Gericht ${id}`, gang, reihenfolge, linieReihenfolge });
const f = (id: string, x: Partial<AnrichteFoto>): AnrichteFoto =>
  ({ id, gericht_id: null, linie_gericht_id: null, anlass_id: null, pfad: `${id}.jpg`, bemerkung: null, erstellt_am: "2026-12-08T10:00:00Z", ...x });

describe("Anrichtefotos", () => {
  it("gruppiert nach Gang in Menüreihenfolge, gleiches Katalog-Gericht nur einmal", () => {
    const r = anrichteGruppen([g("b", "k2", "Hauptgang", 2), g("a", "k1", "Vorspeise", 1), g("c", "k2", "Hauptgang", 1, 2), g("d", null, "Dessert", 3)]);
    expect(r.map((x) => x.gang)).toEqual(["Vorspeise", "Hauptgang", "Dessert"]);
    expect(r[1].gerichte.map((x) => x.id)).toEqual(["b"]);
  });

  it("ordnet Fotos dem Katalog-Gericht oder dem eigenen Gericht zu, neueste zuerst", () => {
    const m = fotosNachGericht([
      f("1", { gericht_id: "k1", erstellt_am: "2026-12-08T09:00:00Z" }),
      f("2", { gericht_id: "k1", erstellt_am: "2026-12-08T11:00:00Z" }),
      f("3", { linie_gericht_id: "z9" }),
      f("4", {}),
    ]);
    expect(m.get("k1")?.map((x) => x.id)).toEqual(["2", "1"]);
    expect(m.get("linie:z9")?.map((x) => x.id)).toEqual(["3"]);
    expect(m.size).toBe(2);
  });

  it("verkleinert auf höchstens 1600 px, vergrössert nie", () => {
    expect(zielMasse(4032, 3024)).toEqual({ breite: 1600, hoehe: 1200 });
    expect(zielMasse(3024, 4032)).toEqual({ breite: 1200, hoehe: 1600 });
    expect(zielMasse(800, 600)).toEqual({ breite: 800, hoehe: 600 });
  });

  it("legt Dateien pro Gericht ab und zeigt die Herkunft", () => {
    expect(fotoPfad(g("z", "k1", "X", 1), "abc")).toBe("k1/abc.jpg");
    expect(fotoPfad(g("z", null, "X", 1), "abc")).toBe("eigen-z/abc.jpg");
    expect(herkunft(f("1", { anlass_id: "a1", erstellt_am: "2026-12-08T23:30:00Z" }), new Map([["a1", "Tasting UBS"]]))).toBe("Tasting UBS, 09.12.2026");
  });
});
