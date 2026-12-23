import { describe, expect, it } from "vitest";
import { ausgeblendet, hinweisText, istPatisserieKomponente, istPatisserieProdukt, istPatisserieRezept, istDessert, istPatisserieGericht, kennungAus, kennungLesen, kennungSchreiben, nurPatisserieNamen, ohnePatisserie, patisserieNamen, patisserieLesen, patisserieSchreiben } from "../lib/patisserie";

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

describe("Desserts überall ausblenden (23.12.2026)", () => {
  const ist = (id: string | null) => id === "pat";

  it("merkt sich die Kennung im Gerät; unlesbar gilt als leer", () => {
    const k = kennungAus([{ id: "k1", produkt_id: "p1", rezept_id: "r1", rezept: { name: "Tarte Tatin" } }]);
    expect(kennungLesen(kennungSchreiben(k))).toEqual(k);
    expect(kennungLesen(null).komponenten.size).toBe(0);
    expect(kennungLesen("kaputt").komponenten.size).toBe(0);
  });

  it("erkennt Gerichte der Patisserie am Gang, an der Kategorie oder an lauter Patisserie-Komponenten", () => {
    expect(istDessert({ gang: "Dessert" })).toBe(true);
    expect(istDessert({ gang: "Hauptgang", kategorie: "Fleisch" })).toBe(false);
    expect(istPatisserieGericht({ gang: "Brot" }, ["pat", "pat"], ist)).toBe(true);
    expect(istPatisserieGericht({ gang: "Vorspeise" }, ["pat", "k"], ist)).toBe(false);
    expect(istPatisserieGericht({ gang: "Vorspeise" }, [], ist)).toBe(false);
  });

  it("blendet einen Artikel nur aus, wenn ihn allein die Patisserie braucht", () => {
    const namen = new Set(["Beeren", "Beeren, gemischt", "Tarte Tatin"]);
    expect(nurPatisserieNamen("Tarte Tatin", namen)).toBe(true);
    expect(nurPatisserieNamen("Beeren, gemischt, Tarte Tatin", namen)).toBe(true);
    expect(nurPatisserieNamen("Kartoffelgratin, Tarte Tatin", namen)).toBe(false);
    expect(nurPatisserieNamen("Tarte Tatin mit Lauch", namen)).toBe(false);
    expect(nurPatisserieNamen(null, namen)).toBe(false);
  });

  it("zählt einen Namen nicht zur Patisserie, wenn auch die Küche eine Komponente so nennt", () => {
    const z = [{ komponente_id: "pat", komponente: "Beeren" }, { komponente_id: "k", komponente: "Beeren" }, { komponente_id: "pat", komponente: "Glace" }];
    expect([...patisserieNamen(z, ist)]).toEqual(["Glace"]);
  });
});
