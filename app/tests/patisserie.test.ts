import { describe, expect, it } from "vitest";
import { ausgeblendet, hinweisText, istPatisserieKomponente, istPatisserieProdukt, istPatisserieRezept, kennungAus, ohnePatisserie, patisserieLesen, patisserieSchreiben } from "../lib/patisserie";

describe("Patisserie ein- und ausblenden", () => {
  it("Vorgabe ausgeblendet; eingeblendet nur nach Wahl", () => {
    expect(patisserieLesen(null)).toBe(false);
    expect(patisserieLesen("aus")).toBe(false);
    expect(patisserieLesen("unsinn")).toBe(false);
    expect(patisserieLesen(patisserieSchreiben(true))).toBe(true);
    expect(patisserieLesen(patisserieSchreiben(false))).toBe(false);
  });
  it("Kennung aus Komponenten: Komponente, Produkt und Rezept", () => {
    const k = kennungAus([{ id: "k1", produkt_id: "p1", rezept_id: "r1" }, { id: "k2", produkt_id: null, rezept_id: null }]);
    expect(istPatisserieKomponente(k, "k2")).toBe(true);
    expect(istPatisserieKomponente(k, "k3")).toBe(false);
    expect(istPatisserieKomponente(k, null)).toBe(false);
    expect(istPatisserieProdukt(k, "p1")).toBe(true);
    expect(istPatisserieRezept(k, "r1")).toBe(true);
    expect(istPatisserieRezept(k, undefined)).toBe(false);
  });
  it("filtert nur, wenn ausgeblendet", () => {
    const zeilen = [{ id: "a", pat: true }, { id: "b", pat: false }, { id: "c", pat: true }];
    const ist = (z: { pat: boolean }) => z.pat;
    expect(ohnePatisserie(zeilen, true, ist)).toBe(zeilen);
    expect(ohnePatisserie(zeilen, false, ist).map((z) => z.id)).toEqual(["b"]);
    expect(ausgeblendet(zeilen, false, ist)).toBe(2);
    expect(ausgeblendet(zeilen, true, ist)).toBe(0);
  });
  it("Hinweistext Einzahl und Mehrzahl", () => {
    expect(hinweisText(1)).toBe("1 Patisserie-Zeile ausgeblendet.");
    expect(hinweisText(3, ["Rezept", "Rezepte"])).toBe("3 Patisserie-Rezepte ausgeblendet.");
  });
});
