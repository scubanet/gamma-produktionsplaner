import { describe, expect, it } from "vitest";
import { einplanZeilen, freiSortieren, leuteText, pruefungSortieren, standPill, type Frei, type Pruefung, type Vorschlag } from "../lib/auslastung";
import { fuellDaten, totalText } from "../lib/gerichte-sammeln";

describe("Auslastung", () => {
  it("nur Kühlen über der Grenze warnt; mehr Arbeit ist Zusatzbedarf", () => {
    expect(standPill({ stand: "darueber", engpass: "kuehlen" }).status).toBe("warn");
    expect(standPill({ stand: "darueber", engpass: "produkte" }).status).toBe("info");
    expect(standPill({ stand: "luft", engpass: "menge" })).toEqual({ status: "ok", text: "Platz" });
  });
  it("Leute mit Freelancern, und was über das grösste Team hinausgeht", () => {
    const team = { fest: 6, hoechstens: 12 };
    expect(leuteText({ leute: 6, leute_noetig: 3.2 }, team)).toBe("6 Leute");
    expect(leuteText({ leute: 9, leute_noetig: 8.4 }, team)).toBe("9 Leute (+3 Freelancer)");
    expect(leuteText({ leute: 12, leute_noetig: 14.1 }, team)).toBe("12 Leute, gebraucht 15");
  });
  it("einplanen nur mit Komponente, Tag und Menge", () => {
    const v = { komponente_id: "k", tag: "2027-01-11", menge: 5, einheit: "kg" } as Vorschlag;
    expect(einplanZeilen([v, { ...v, komponente_id: null }, { ...v, menge: null }])).toEqual([{ komponente_id: "k", tag: "2027-01-11", menge: 5, einheit: "kg" }]);
  });
  it("zu viel Eingeplantes zuerst, dann nach Ablauf; Rezepte nach Dringlichkeit", () => {
    const f = (art: string, bis: string) => ({ art, verbrauchen_bis: bis, produkt: "x" }) as Frei;
    expect(freiSortieren([f("lager", "2027-01-05"), f("eingeplant", "2027-02-01"), f("abgelaufen", "2027-01-01")]).map((x) => x.art)).toEqual(["eingeplant", "abgelaufen", "lager"]);
    const p = (stand: string, bis: string) => ({ stand, produzieren_bis: bis, produkt: "x" }) as Pruefung;
    expect(pruefungSortieren([p("entwurf", "2027-01-04"), p("neu", "2027-01-12"), p("neu", "2027-01-08")]).map((x) => x.produzieren_bis)).toEqual(["2027-01-08", "2027-01-12", "2027-01-04"]);
  });
});

describe("Gerichte ergänzen", () => {
  it("Total je nach Bezug, ohne Gäste mit Platzhalter", () => {
    expect(totalText({ menge_total: 51, art: "Stk", ohne_gaeste: 0 })).toBe("51 Stk");
    expect(totalText({ menge_total: 15, art: "kg", ohne_gaeste: 1 })).toBe("15.0 kg + [Gäste]");
    expect(totalText({ menge_total: 0, art: "Gast", ohne_gaeste: 2 })).toBe("[Gäste]");
  });
  it("bestehende mit id, neue mit Name und Kategorie; leere Menge bleibt offen", () => {
    const z = { komponenteId: "a", name: "Apfel", kategorie: "", menge: "600", einheit: "g" };
    expect(fuellDaten([z, { ...z, komponenteId: null, name: "Neu", kategorie: "Sauce", menge: "" }])).toEqual({
      daten: [{ komponente_id: "a", menge: 600, einheit: "g" }, { name: "Neu", kategorie: "Sauce", menge: null, einheit: "g" }],
    });
    expect(fuellDaten([])).toHaveProperty("fehler");
    expect(fuellDaten([{ ...z, komponenteId: null }])).toHaveProperty("fehler");
    expect(fuellDaten([{ ...z, menge: "viel" }])).toHaveProperty("fehler");
  });
});
