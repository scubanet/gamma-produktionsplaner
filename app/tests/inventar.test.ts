import { describe, expect, it } from "vitest";
import { inventarAuswahl, inventarGruppen, monat } from "../lib/inventar";
import type { Inventur } from "../lib/inventur";
import type { ExcelZeile } from "../lib/inventur-excel";
import { sichtbar } from "../lib/stufe";

const i = (o: Partial<Inventur>): Inventur => ({ id: "a", name: "Inventur", stichtag: "2026-12-30", gestartet_am: "2026-12-30T10:00:00Z", gestartet_von: null, gebucht_am: null, gebucht_von: null, verworfen_am: null, verworfen_von: null, ...o });
const z = (o: Partial<ExcelZeile>): ExcelZeile => ({ art: "zukauf", code: null, bezeichnung: "Öl", gruppe: "Saviva", orte: null, einheit: "l", inhalt: null, soll: null, gezaehlt: 1, menge: 1, preis: null, wert: null, status: "gezaehlt", herleitung: null, ...o });

describe("Inventar pro Monat", () => {
  it("nennt den Monat des Stichtags, auch am Monatsrand", () => {
    expect([monat("2026-12-31"), monat("2027-01-01")]).toEqual(["Dezember 2026", "Januar 2027"]);
  });
  it("neuster Stichtag zuoberst, Entwurf bezeichnet, Verworfenes weg", () => {
    const l = inventarAuswahl([i({ id: "dez", gebucht_am: "2027-01-03T08:00:00Z" }), i({ id: "jan", stichtag: "2027-01-31" }), i({ id: "weg", verworfen_am: "2027-01-01T08:00:00Z" })]);
    expect(l).toEqual([{ value: "jan", label: "Januar 2027 (Entwurf)" }, { value: "dez", label: "Dezember 2026" }]);
    expect(inventarAuswahl([i({}), i({ id: "b", stichtag: "2026-12-05", gebucht_am: "2026-12-06T08:00:00Z" })]).map((x) => x.label)).toEqual(["Dezember 2026, 30.12.2026 (Entwurf)", "Dezember 2026, 05.12.2026"]);
  });
  it("trennt Eigenproduktion und Zukauf; mit 0 gezählt ist gezählt", () => {
    const zeilen = [z({ bezeichnung: "Reis" }), z({}), z({ art: "beutel", bezeichnung: "Jus", menge: 0 }), z({ art: "beutel", bezeichnung: "Gratin", menge: null })];
    const namen = (a: "gezaehlt" | "nicht_gezaehlt" | "alle") => inventarGruppen(zeilen, a).map((g) => [g.art, g.zeilen.map((x) => x.bezeichnung)]);
    expect(namen("gezaehlt")).toEqual([["beutel", ["Jus"]], ["zukauf", ["Öl", "Reis"]]]);
    expect(namen("nicht_gezaehlt")).toEqual([["beutel", ["Gratin"]]]);
    expect(namen("alle")).toEqual([["beutel", ["Gratin", "Jus"]], ["zukauf", ["Öl", "Reis"]]]);
  });
  it("sehen nur Stufen mit Preisen", () => {
    expect([sichtbar("admin", "/lager/inventar/"), sichtbar("benutzer", "/lager/inventar/"), sichtbar("kueche", "/lager/inventar/"), sichtbar("kueche", "/lager/")]).toEqual([true, true, false, true]);
  });
});
