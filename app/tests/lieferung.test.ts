import { describe, expect, it } from "vitest";
import { empfangKnopf, empfangSchluessel, empfangSuche, gesamtgewicht, offeneGruppen, patisserieTeilen, positionText, zahlLesen, type EmpfangKiste, type EmpfangLos, type Lieferposition } from "../lib/lieferung";

const pos = (o: Partial<Lieferposition>) => ({ position_id: "b:1:kg", art: "beutel", name: "Fleisch", einheit: "kg", soll: 15, ist: 0, lager_beutel: 9, lager_fehlt: 0, beutel_noetig: 8, zaehlt: true, erledigt: false, tk: false, abteilung: "Kühlraum", ...o }) as Lieferposition;
const kiste = (nummer: number, inhalt: string[]): EmpfangKiste => ({ nummer, code: `K-AAAAA${nummer}`, titel: `Kiste ${nummer}`, lagerung: "tk", gewicht_kg: 1, fehlt: false, inhalt: inhalt.map((name) => ({ name, menge: 1, einheit: "kg", beutel: 1 })) });
const los = (name: string): EmpfangLos => ({ position: `a:${name}`, name, menge: 1, einheit: "Stk", beutel: null, tk: false, gewicht_kg: null, fehlt: false });

describe("Lieferung", () => {
  it("zeigt fehlende Tara und Stückgewichte als Platzhalter", () => {
    expect(gesamtgewicht({ gesamt_kg: 31.5, tara_fehlt: true, art: "palette" })).toBe("31.5 kg + Palette [Tara]");
    expect(gesamtgewicht({ gesamt_kg: 33, tara_fehlt: false, ohne_gewicht: 1, art: "rollwagen" })).toBe("33.0 kg + Stückware [Gewicht]");
    expect(gesamtgewicht({ gesamt_kg: 40, ohne_tara: 2 })).toBe("40.0 kg + 2× [Tara]");
  });

  it("gruppiert Offenes nach Lagerort, passend zur Kiste zuerst", () => {
    const p = [pos({}), pos({ position_id: "2", tk: true, abteilung: "TK" }), pos({ position_id: "3", erledigt: true, abteilung: "Weg" }), pos({ position_id: "4", zaehlt: false, abteilung: "Weg" })];
    expect(offeneGruppen(p).map((g) => g.name)).toEqual(["Kühlraum", "TK"]);
    expect(offeneGruppen(p, "tk").map((g) => g.name)).toEqual(["TK", "Kühlraum"]);
  });

  it("trennt Patisserie von der Küche", () => {
    const p = [pos({}), pos({ position_id: "2", produkt_id: "mousse", tk: true }), pos({ position_id: "3" })];
    const [kueche, patisserie] = patisserieTeilen(p, (x) => x.produkt_id === "mousse");
    expect([kueche.map((x) => x.position_id), patisserie.map((x) => x.position_id)]).toEqual([["b:1:kg", "3"], ["2"]]);
  });

  it("sagt, was nötig ist und was im Lager fehlt", () => {
    expect(positionText(pos({ ist: 4, lager_beutel: 2, lager_fehlt: 7 }))).toBe("15.00 kg nötig · 4.00 kg gepackt · 2 Beutel im Lager · 7.00 kg fehlen im Lager");
    expect(positionText(pos({ art: "abhaken", soll: null as unknown as number, lager_fehlt: null as unknown as number }))).toBe("[Menge] im Bedarf · ohne Etikett");
  });

  it("warnt bei einer kleinen Fehlmenge, die als gepackt gilt", () => {
    expect(positionText(pos({ soll: 2.1, ist: 2, erledigt: true, lager_beutel: 0, lager_fehlt: 0.1 }))).toBe("2.10 kg nötig · 2.00 kg gepackt · 100 g weniger als nötig · 0 Beutel im Lager");
  });

  it("liest Zahlen", () => {
    expect([zahlLesen("2,5"), zahlLesen("2.5", true), zahlLesen("8", true), zahlLesen(""), zahlLesen("-1")]).toEqual([2.5, null, 8, null, null]);
  });
});

describe("Empfang", () => {
  it("nimmt nur einen vollständigen Schlüssel", () => {
    expect(empfangSchluessel(`#${"0123456789abcdef".repeat(2)}`)).toHaveLength(32);
    expect([empfangSchluessel(""), empfangSchluessel("#K-7BMHPP")]).toEqual([null, null]);
  });
  it("zählt auf dem Knopf, was da ist", () => {
    const kisten = [kiste(1, ["Eis"]), kiste(2, ["Brot"])];
    expect(empfangKnopf({ kisten, lose: [] }, new Set())).toBe("Alle 2 Kisten da");
    expect(empfangKnopf({ kisten, lose: [] }, new Set(["K-AAAAA2"]))).toBe("1 von 2 Kisten da");
    expect(empfangKnopf({ kisten: [], lose: [los("Brot")] }, new Set())).toBe("1 Position da");
    expect(empfangKnopf({ kisten, lose: [los("Salz")] }, new Set(["a:Salz"]))).toBe("2 von 3 Teilen da");
  });
  it("findet das Produkt in der Kiste", () => {
    const r = empfangSuche({ kisten: [kiste(1, ["Eis"]), kiste(2, ["Brot"])], lose: [los("Brötchen")] }, "br");
    expect([r.kisten.map((k) => k.nummer), r.lose.map((l) => l.name)]).toEqual([[2], ["Brötchen"]]);
  });
});
