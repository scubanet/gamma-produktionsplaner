import { describe, expect, it } from "vitest";
import { grundText, mitnehmenGruppen, type FreieZeile } from "../lib/mitnehmen";
import type { OhneEtikett, Zeile } from "../lib/packliste";

const mit = (x: Partial<Zeile>): Zeile => ({
  anlass_id: "a", beutel: 0, datum: "2026-12-20", einheit: "kg", herleitung: null, ist: 0, kategorie: "Fleisch", kisten: 0,
  produkt: "Kalbsnierstück", produkt_code: null, produkt_id: "p1", reihenfolge: 1, service: "Weihnachtsessen", service_id: "s1",
  soll: 13.77, status: "offen", zu_klaeren: 0,
  ...x,
});
const ohne = (x: Partial<OhneEtikett>): OhneEtikett => ({
  einheit: "kg", grund: "nur vor Ort", kategorie: "Basiskomponenten", komponente: "Zitrone", komponente_id: "k1", menge: 0.306, service_id: "s1",
  ...x,
});
const frei = (x: Partial<FreieZeile>): FreieZeile => ({ id: "f1", was: "Brötli", menge: "2 Kisten", kuerzel: "DW", geaendert_am: "2026-12-12T10:00:00Z", ...x });

describe("Mitnehmen", () => {
  it("drei Gruppen, sortiert nach Kategorie und Name, leere fallen weg", () => {
    const g = mitnehmenGruppen(
      [mit({}), mit({ produkt: "Marronisuppe", produkt_id: "p2", kategorie: "Suppe", einheit: "l", soll: 6.885 }), mit({ produkt: "Cranberry", produkt_id: "p3", kategorie: "Basiskomponenten", soll: 0.459 })],
      [ohne({}), ohne({ komponente: "Focaccia", komponente_id: "k2", kategorie: "Brot & Butter", grund: "Status Zukauf", menge: 1.836 })],
      [],
      [],
    );
    expect(g.map((x) => x.titel)).toEqual(["Mit Etikett", "Ohne Etikett"]);
    expect(g[0].zeilen.map((z) => z.name)).toEqual(["Cranberry", "Kalbsnierstück", "Marronisuppe"]);
    expect(g[0].zeilen.map((z) => z.menge)).toEqual(["459 g", "13.77 kg", "6.89 l"]);
    expect(g[1].zeilen.map((z) => [z.name, z.hinweis])).toEqual([["Zitrone", "vor Ort"], ["Focaccia", "Zukauf"]]);
  });
  it("Beutel und Kisten als Hinweis, Stand aus der Scan-App", () => {
    const [g] = mitnehmenGruppen([mit({ beutel: 4, kisten: 1, status: "erreicht" })], [], [], []);
    expect(g.zeilen[0].hinweis).toBe("4 Beutel in 1 Kiste");
    expect(g.zeilen[0].stand?.text).toBe("gepackt");
  });
  it("Häkchen über den Schlüssel, freie Zeilen in Erfassungsreihenfolge", () => {
    const g = mitnehmenGruppen(
      [mit({})],
      [ohne({})],
      [frei({ id: "f2", was: "Zitronen", geaendert_am: "2026-12-12T11:00:00Z" }), frei({})],
      [{ schluessel: "p:p1:kg", kuerzel: "DW", erledigt_am: "x" }, { schluessel: "k:k1:kg", kuerzel: null, erledigt_am: "x" }, { schluessel: "f:f2", kuerzel: null, erledigt_am: "x" }],
    );
    expect(g.map((x) => x.zeilen.map((z) => !!z.haken))).toEqual([[true], [true], [false, true]]);
    expect(g[2].zeilen.map((z) => [z.name, z.menge])).toEqual([["Brötli", "2 Kisten"], ["Zitronen", "2 Kisten"]]);
  });
  it("ohne Soll: Platzhalter, kein Stand", () => {
    const [g] = mitnehmenGruppen([mit({ soll: null, status: "ohne_soll" })], [], [], []);
    expect(g.zeilen[0].menge).toBe("[Menge] kg");
    expect(g.zeilen[0].stand).toBeNull();
  });
  it("nach Lagerort sortiert, ohne Ort am Schluss, Ort als Hinweis", () => {
    const orte = new Map([["p2", { name: "TK-Container 1", reihenfolge: 3 }], ["p3", { name: "Kühlraum Küche", reihenfolge: 1 }], ["k1", { name: "Economat", reihenfolge: 9 }]]);
    const g = mitnehmenGruppen(
      [mit({}), mit({ produkt: "Marronisuppe", produkt_id: "p2", kategorie: "Suppe" }), mit({ produkt: "Zander", produkt_id: "p3", kategorie: "Fisch" })],
      [ohne({ komponente: "Mandeln", komponente_id: "k2" }), ohne({})],
      [],
      [],
      orte,
    );
    expect(g[0].zeilen.map((z) => [z.name, z.lagerort])).toEqual([["Zander", "Kühlraum Küche"], ["Marronisuppe", "TK-Container 1"], ["Kalbsnierstück", null]]);
    expect(g[1].zeilen.map((z) => z.name)).toEqual(["Zitrone", "Mandeln"]);
  });
  it("unbekannter Grund bleibt stehen", () => {
    expect(grundText("Lagerware")).toBe("Lagerware");
    expect(grundText("Status offen")).toBe("System offen");
  });
});
