import { describe, expect, it } from "vitest";
import { lagerortOptionen, passendeArten, passtLagerort, type Lagerort } from "../lib/lagerort";
import { bestandFiltern, type Bestand } from "../lib/lager";

const ort = (id: string, name: string, art: string, aktiv = true): Lagerort => ({ id, name, art, aktiv, reihenfolge: 0 });
const orte = [ort("k1", "Kühlraum Küche", "kuehlung"), ort("t1", "Tiefkühler Küche", "tk"), ort("e1", "Economat", "economat"), ort("alt", "Alter Kühler", "kuehlung", false)];

describe("Lagerort", () => {
  it("passende Arten aus den Häkchen und aus dem Text der Lager-Views", () => {
    expect(passendeArten({ lager_tk: true })).toEqual(["tk"]);
    expect(passendeArten({ lager_0_2: true, lager_trocken: true })).toEqual(["kuehlung", "economat"]);
    expect(passendeArten("0–2 °C, TK −18 °C")).toEqual(["kuehlung", "tk"]);
    expect(passendeArten(null)).toEqual([]);
  });

  it("bietet passende Orte zuerst an, die übrigen sind trotzdem wählbar, inaktive nur wenn zugeteilt", () => {
    const o = lagerortOptionen(orte, ["tk"], null);
    expect(o.map((x) => x.value)).toEqual(["", "t1", "k1", "e1"]);
    expect(o[2].label).toBe("Kühlraum Küche · andere Lagerung");
    expect(lagerortOptionen(orte, [], "alt").map((x) => x.label)).toContain("Alter Kühler (inaktiv)");
    expect(lagerortOptionen(orte, [], null).map((x) => x.value)).toEqual(["", "k1", "t1", "e1"]);
  });

  it("filtert die Lagerliste nach Ort und «ohne Lagerort»", () => {
    expect(passtLagerort("k1", "")).toBe(true);
    expect(passtLagerort(null, "ohne")).toBe(true);
    expect(passtLagerort("k1", "ohne")).toBe(false);
    expect(passtLagerort("k1", "k1")).toBe(true);
    const z = (p: Partial<Bestand>) => ({ produkt: "A", produkt_code: "P1", kategorie: "Sauce", lagerung: "0–2 °C", lagerort: null, lagerort_id: null, beutel: 1, beutel_abgelaufen: 0, tage_bis_ablauf: 9, ...p }) as Bestand;
    const zeilen = [z({ produkt: "Jus", lagerort_id: "k1", lagerort: "Kühlraum Küche" }), z({ produkt: "Glace" })];
    expect(bestandFiltern(zeilen, { suche: "", ablauf: "", lagerort: "k1" }).map((x) => x.produkt)).toEqual(["Jus"]);
    expect(bestandFiltern(zeilen, { suche: "kühlraum", ablauf: "" }).map((x) => x.produkt)).toEqual(["Jus"]);
  });
});
