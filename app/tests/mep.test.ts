import { describe, expect, it } from "vitest";
import { gerichtTitel, mepGerichte, mepMenge, mepNurPatisserie, mepStueck, mepRubriken, mepServices, mepStand, type MepZeile } from "../lib/mep";

const zeile = (x: Partial<MepZeile>): MepZeile => ({
  anlass_id: "a", service_id: "s1", service: "Weihnachtsessen", service_datum: "2026-12-20", gaeste: 153, service_reihenfolge: 1,
  linie_gericht_id: "g1", gang: "Vorspeise", gericht: "Rindstatar", gericht_reihenfolge: 1, anteil: 1, gericht_id: null,
  geschirr: null, sauce: null, garnitur: null, notiz: null, notiz_kuerzel: null, notiz_am: null,
  linie_komponente_id: "k1", komponente_id: "c1", komponente: "Rindstatar", komponente_reihenfolge: 1, menge_pro_gast: 50, einheit: "g",
  menge: 7.65, einheit_total: "kg", herleitung: "50 g/Gast × 153 Gäste", system: ["SF"], regeneration: null, posten: "Küche", ab_lager: false,
  stand: "offen", produziert_am: null, mep_am: null, mep_kuerzel: null, stueck_g: null, stueck: null,
  ...x,
});

describe("Gerichte und Rubriken", () => {
  const zeilen = [
    zeile({}),
    zeile({ linie_komponente_id: "k2", komponente: "Pickles", komponente_reihenfolge: 3, menge: 0.765, posten: "Patisserie" }),
    zeile({ linie_komponente_id: "k3", komponente: "Pommery-Senf", komponente_reihenfolge: 2 }),
    zeile({ linie_gericht_id: "g2", gang: "Hauptgang", gericht: "Livestation 2 & 4: Kalbsnierstück mit Gratin (120 g Fleisch, Annahme)", gericht_reihenfolge: 5, linie_komponente_id: "k4" }),
    zeile({ linie_gericht_id: "g3", gang: "Hauptgang", gericht: "Livestation 2 & 4: Truthahn-Cordon-bleu", gericht_reihenfolge: 6, linie_komponente_id: "k5" }),
    zeile({ linie_gericht_id: "g4", gang: "Dessert", gericht: "Cheesecake", gericht_reihenfolge: 9, linie_komponente_id: null }),
    zeile({ service_id: "s2", service: "Zweiter", service_reihenfolge: 2, linie_komponente_id: "k1" }),
  ];
  it("Services in Reihenfolge", () => {
    expect(mepServices(zeilen).map((s) => s.name)).toEqual(["Weihnachtsessen", "Zweiter"]);
  });
  it("nur der gewählte Service, Komponenten sortiert, Gericht ohne Komponenten bleibt", () => {
    const g = mepGerichte(zeilen, "s1");
    expect(g.map((x) => x.id)).toEqual(["g1", "g2", "g3", "g4"]);
    expect(g[0].komponenten.map((k) => k.name)).toEqual(["Rindstatar", "Pommery-Senf", "Pickles"]);
    expect(g[0].komponenten[2].patisserie).toBe(true);
    expect(g[3].komponenten).toEqual([]);
  });
  it("Patisserie: nur markierte Komponenten, Gerichte ohne fallen weg", () => {
    const p = mepNurPatisserie(mepGerichte(zeilen, "s1"));
    expect(p.map((g) => g.id)).toEqual(["g1"]);
    expect(p[0].komponenten.map((k) => k.name)).toEqual(["Pickles"]);
  });
  it("Rubrik aus dem Teil vor dem Doppelpunkt, sonst Gang; Annahme separat", () => {
    expect(mepRubriken(mepGerichte(zeilen, "s1")).map((r) => [r.rubrik, r.gerichte.length])).toEqual([
      ["Vorspeise", 1],
      ["Livestation 2 & 4", 2],
      ["Dessert", 1],
    ]);
    expect(gerichtTitel({ bezeichnung: "Livestation 2 & 4: Kalbsnierstück mit Gratin (120 g Fleisch, Annahme)", gang: "Hauptgang" })).toEqual({
      rubrik: "Livestation 2 & 4",
      name: "Kalbsnierstück mit Gratin",
      annahme: "120 g Fleisch, Annahme",
    });
    expect(gerichtTitel({ bezeichnung: "Kalb: Tatar | Tartelette", gang: "Vorspeise" }).rubrik).toBe("Kalb");
    expect(gerichtTitel({ bezeichnung: "Mini Gipfeli", gang: "" }).rubrik).toBe("Weitere");
  });
});

describe("Anzeige", () => {
  it("Menge für die Küche", () => {
    expect(mepMenge(7.65, "kg")).toBe("7.65 kg");
    expect(mepMenge(0.765, "kg")).toBe("765 g");
    expect(mepMenge(0.357, "l")).toBe("3.6 dl");
    expect(mepMenge(152.4, "Stk")).toBe("153 Stk");
    expect(mepMenge(null, "kg")).toBe("[Menge]");
  });
  it("Stückgewicht und Anzahl Stück", () => {
    expect(mepStueck(440, 40)).toBe("440 Stk à 40 g");
    expect(mepStueck(12, 12.5)).toBe("12 Stk à 12.5 g");
    expect(mepStueck(null, null)).toBe("[Stückgewicht]");
    expect(mepStueck(null, 40)).toBe("[Stück] à 40 g");
    const k = mepGerichte([zeile({ stueck_g: 40, stueck: 220 })], "s1")[0].komponenten[0];
    expect([k.stueckG, k.stueck]).toEqual([40, 220]);
  });
  it("Stand nie kritisch", () => {
    expect(mepStand("produziert")).toEqual({ text: "Produziert", pill: "ok" });
    expect(mepStand("offen").pill).toBe("neutral");
    expect(mepStand("vor_ort").text).toBe("Vor Ort");
    expect(mepStand(null).text).toBe("–");
  });
});
