import { describe, expect, it } from "vitest";
import { gerichtTitel, mepGerichte, mepMenge, mepNurPatisserie, mepOhnePatisserie, mepPatisserieZahl, mepRubriken, mepServices, mepStand, type MepZeile } from "../lib/mep";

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
  it("Lagerort nur, wo dem Produkt einer zugeteilt ist", () => {
    const g = mepGerichte([zeile({}), zeile({ linie_komponente_id: "k2", komponente_id: "c2", komponente_reihenfolge: 2 })], "s1", new Map([["c1", "Container TK 1"]]));
    expect(g[0].komponenten.map((k) => k.lagerort)).toEqual(["Container TK 1", null]);
    expect(mepGerichte(zeilen, "s1")[0].komponenten[0].lagerort).toBeNull();
  });
  it("Patisserie: nur markierte Komponenten, Gerichte ohne fallen weg", () => {
    const p = mepNurPatisserie(mepGerichte(zeilen, "s1"));
    expect(p.map((g) => g.id)).toEqual(["g1"]);
    expect(p[0].komponenten.map((k) => k.name)).toEqual(["Pickles"]);
  });
  it("ohne Patisserie: markierte Komponenten und der Gang Dessert fehlen (Dominik 23.12.2026: Desserts überall aus)", () => {
    const g = mepGerichte(zeilen, "s1");
    const o = mepOhnePatisserie(g);
    expect(o.map((x) => x.id)).toEqual(["g1", "g2", "g3"]);
    expect(o[0].komponenten.map((k) => k.name)).toEqual(["Rindstatar", "Pommery-Senf"]);
    // Pickles und das Dessert g4 ohne Komponenten.
    expect(mepPatisserieZahl(g)).toBe(2);
    // Gericht nur aus Patisserie fällt weg.
    const nurPat = mepGerichte([zeile({ linie_gericht_id: "d", gericht: "Dessert", komponente: "Mousse", posten: "Patisserie" })], "s1");
    expect(mepOhnePatisserie(nurPat)).toEqual([]);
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
  it("Stand nie kritisch", () => {
    expect(mepStand("produziert")).toEqual({ text: "Produziert", pill: "ok" });
    expect(mepStand("offen").pill).toBe("neutral");
    expect(mepStand("vor_ort").text).toBe("Vor Ort");
    expect(mepStand(null).text).toBe("–");
  });
});
