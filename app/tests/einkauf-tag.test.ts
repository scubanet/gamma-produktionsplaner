import { describe, expect, it } from "vitest";
import { OHNE_ARTIKEL, basisLagerText, OHNE_LIEFERANT, bestellMenge, bestellZeile, mengeText, nachLieferant, naechsterProduktionstag, type EinkaufPosition } from "../lib/einkauf-tag";

const pos = (x: Partial<EinkaufPosition>): EinkaufPosition => ({
  schluessel: x.artikel_id ?? `zutat:${x.artikel ?? "x"}`, artikel_id: null, artikel: "x", zutat: null, artikelnummer: null, einheit: "kg",
  menge: null, menge_bekannt: null, preis_pro_einheit: null, kosten_chf: null, lieferant_id: null, lieferant: null, zukauf: false,
  offen_grund: null, fuer: null, herleitung: null, auf_bestellliste: null, ...x,
});

describe("Einkauf für morgen", () => {
  it("nächster Produktionstag: Mo–Fr, am Freitag und am Wochenende der Montag", () => {
    expect(naechsterProduktionstag("2026-12-16")).toBe("2026-12-17"); // Mi → Do
    expect(naechsterProduktionstag("2026-12-18")).toBe("2026-12-21"); // Fr → Mo
    expect(naechsterProduktionstag("2026-12-19")).toBe("2026-12-21"); // Sa → Mo
    expect(naechsterProduktionstag("2026-12-20")).toBe("2026-12-21"); // So → Mo
  });

  it("gruppiert nach Lieferant, dann ohne Lieferant, dann ohne Artikel", () => {
    const g = nachLieferant([
      pos({ artikel: "Rollgerste", zutat: "Rollgerste" }),
      pos({ artikel_id: "a1", artikel: "Butter 1kg" }),
      pos({ artikel_id: "a2", artikel: "Pecorino", lieferant_id: "l2", lieferant: "Bianchi" }),
      pos({ artikel_id: "a3", artikel: "Eigelb", lieferant_id: "l1", lieferant: "Keller" }),
      pos({ artikel_id: "a4", artikel: "Vollei", lieferant_id: "l1", lieferant: "Keller" }),
    ]);
    expect(g.map((x) => x.titel)).toEqual(["Bianchi", "Keller", "Ohne Lieferant", "Ohne Artikel"]);
    expect(g[1].positionen.map((p) => p.artikel)).toEqual(["Eigelb", "Vollei"]);
    expect(g[2].schluessel).toBe(OHNE_LIEFERANT);
    expect(g[3].schluessel).toBe(OHNE_ARTIKEL);
  });

  it("Menge lesbar, teilweise mit Platzhalter, ohne Artikel laut Rezept", () => {
    expect(mengeText(pos({ artikel_id: "a", menge: 3.85 }))).toBe("3.85 kg");
    expect(mengeText(pos({ artikel_id: "a", menge: 0.039 }))).toBe("39 g");
    expect(mengeText(pos({ artikel_id: "a", einheit: "Liter", menge: 2.713 }))).toBe("2.71 l");
    expect(mengeText(pos({ artikel_id: "a", menge: null, menge_bekannt: 2 }))).toBe("2.00 kg + [Menge]");
    expect(mengeText(pos({ artikel_id: "a", einheit: "Bund" }))).toBe("[Menge]");
    expect(mengeText(pos({ artikel: "Rollgerste", menge: 9.9 }))).toBe("9.90 kg laut Rezept");
  });

  it("Bestellmenge auf 2 Stellen aufgerundet, unbekannt bleibt offen", () => {
    expect(bestellMenge({ menge: 4.097, menge_bekannt: 4.097 })).toBe(4.1);
    expect(bestellMenge({ menge: 33, menge_bekannt: 33 })).toBe(33);
    expect(bestellMenge({ menge: null, menge_bekannt: 2 })).toBeNull();
  });

  it("Zeile für die Bestellliste mit Artikel, Lieferant und Bemerkung", () => {
    const z = bestellZeile(pos({ artikel_id: "a3", artikel: "Eigelb", artikelnummer: "123", einheit: "kg", menge: 3.85, lieferant_id: "l1", fuer: "Carbonara Eikäsemasse" }), "2026-12-17", "DW");
    expect(z).toMatchObject({ bezeichnung: "Eigelb", artikel_id: "a3", artikelnummer: "123", menge: 3.85, einheit: "kg", lieferant_id: "l1", kuerzel: "DW", bemerkung: "Produktion Do 17.12.: Carbonara Eikäsemasse" });
    const o = bestellZeile(pos({ artikel: "Rollgerste", zutat: "Rollgerste", menge: 9.9 }), "2026-12-17", "");
    expect(o).toMatchObject({ artikel_id: null, menge: 9.9, einheit: "kg", lieferant_id: null, kuerzel: null });
  });
});

describe("basisLagerText", () => {
  it("meldet, ob der Lagerbestand reicht", () => {
    expect(basisLagerText({ menge_kg: 134.075, im_lager: 352.5, lager_einheit: "l", auch_eingeplant: false })).toContain("reicht");
    expect(basisLagerText({ menge_kg: 134, im_lager: 100, lager_einheit: "l", auch_eingeplant: false })).toContain("es fehlen");
    expect(basisLagerText({ menge_kg: 10, im_lager: null, lager_einheit: null, auch_eingeplant: false })).toBe("nicht an Lager: eigene Charge einplanen");
    expect(basisLagerText({ menge_kg: 10, im_lager: 0, lager_einheit: "l", auch_eingeplant: true })).toContain("selben Tag");
  });
});
