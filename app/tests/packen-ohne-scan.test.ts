import { describe, expect, it } from "vitest";
import { fehltText, inhaltText, packbar } from "../lib/packen-ohne-scan";
import { abteilungen, type Position } from "../lib/packliste";

const pos = (p: Partial<Position>) => ({ position: "b:1:kg", art: "beutel", abteilung: "Kühlraum", abteilung_sortierung: 1, name: "Jus", soll: 4, lager_beutel: 2, erledigt: false, zaehlt: true, ...p }) as Position;

describe("Packen ohne Scan", () => {
  it("sagt, was in welche Kiste gehört", () => {
    expect(inhaltText({ code: "K-A", titel: "Kiste 4", neu: true, inhalt: [{ produkt: "Rindsschulter", beutel: 5, menge: 25, einheit: "kg" }, { produkt: "Brot", beutel: 1, menge: 20, einheit: "Stk" }] }))
      .toMatch(/^Kiste 4 \(neu\): 5 Beutel Rindsschulter \(25.*kg\), 1 Beutel Brot \(20.*Stk\)$/);
    expect(fehltText({ produkt: "BBQ-Sauce", menge: 3, einheit: "kg" })).toMatch(/^Fehlt im Lager: 3.*kg BBQ-Sauce$/);
    expect(fehltText({ produkt: "Brioche", menge: null, einheit: "Stk" })).toContain("[Menge]");
  });

  it("«Alles gepackt» nimmt nur, was da ist und noch offen ist", () => {
    const l = [pos({ position: "a" }), pos({ position: "b", lager_beutel: 0 }), pos({ position: "c", erledigt: true }), pos({ position: "d", art: "abhaken", lager_beutel: 0 }), pos({ position: "e", soll: null })];
    expect(packbar(l).map((p) => p.position)).toEqual(["a", "d"]);
  });

  it("eben Gepacktes bleibt unter «Noch offen» an seinem Platz stehen", () => {
    const l = [pos({ position: "a", name: "A", erledigt: true }), pos({ position: "b", name: "B" }), pos({ position: "c", name: "C", erledigt: true })];
    expect(abteilungen(l, true, new Set(["a"]))[0].positionen.map((p) => p.position)).toEqual(["a", "b"]);
  });
});
