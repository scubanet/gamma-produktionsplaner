import { describe, expect, it } from "vitest";
import { einheitLabel, grammProStueck } from "../lib/stueck";
import { deckungText, eingeplantListe, lagerZeileEinplanen, verschiebenMengeText, vorschlagArgs, vorschlagMenge } from "../lib/einplanen";

const HEUTE = "2026-12-23";

describe("Einplanen immer ans Lager", () => {
  it("fragt den Vorschlag für die Welle oder den Anlass ab", () => {
    expect(vorschlagArgs({ art: "welle", saisonId: "s1", welle: 2 }, "k1")).toEqual({ p_komponente: "k1", p_saison: "s1", p_welle: 2 });
    expect(vorschlagArgs({ art: "anlass", anlassId: "a1", anlass: "X" }, "k1")).toEqual({ p_komponente: "k1", p_anlass: "a1" });
    expect(vorschlagMenge({ menge: 12.5 })).toBe("12.5");
    expect(vorschlagMenge({ menge: 0 })).toBe("");
  });

  it("baut eine Lagerproduktion ohne Bezug zum Anlass, Menge ist Pflicht", () => {
    const e = { tag: "2026-12-24", menge: "12,5", bemerkung: "" };
    expect(lagerZeileEinplanen("k1", "kg", e, HEUTE)).toEqual({ komponente_id: "k1", menge: 12.5, einheit: "kg", tag: "2026-12-24", bemerkung: null });
    expect(lagerZeileEinplanen("k1", "kg", { ...e, menge: "" }, HEUTE)).toHaveProperty("fehler");
    expect(lagerZeileEinplanen("k1", "kg", { ...e, tag: "2026-12-22" }, HEUTE)).toEqual({ fehler: "Der Tag liegt in der Vergangenheit." });
    expect(lagerZeileEinplanen("k1", "kg", { ...e, tag: HEUTE }, HEUTE)).toHaveProperty("menge", 12.5);
  });

  it("plant auch in Stück, nur ganze Zahlen", () => {
    const e = { tag: "2026-12-24", menge: "3000", bemerkung: "" };
    expect(lagerZeileEinplanen("k1", "Stk", e, HEUTE)).toMatchObject({ menge: 3000, einheit: "Stk" });
    expect(lagerZeileEinplanen("k1", "Stk", { ...e, menge: "12.5" }, HEUTE)).toEqual({ fehler: "Menge: bei Stück eine ganze Zahl." });
  });

  it("liest das Gewicht pro Stück", () => {
    expect(grammProStueck("13")).toBe(13);
    expect(grammProStueck(" 12,5 ")).toBe(12.5);
    expect(grammProStueck("")).toBeNull();
    expect(grammProStueck("0")).toBeUndefined();
    expect(grammProStueck("ca. 13")).toBeUndefined();
    expect(einheitLabel("Stk")).toBe("Stück");
  });

  it("zeigt alte Termine und Lagerproduktion zusammen nach Tag", () => {
    const z = (id: string, tag: string) => ({ id, tag, menge: 1, einheit: "kg", bemerkung: null, erledigt_am: null });
    expect(eingeplantListe([z("t", "2026-12-28")], [z("l", "2026-12-24")]).map((x) => `${x.art} ${x.id}`)).toEqual(["lager l", "termin t"]);
  });

  it("bildet die Texte", () => {
    expect(deckungText({ deckung: "lager", eingeplant_am: null })).toBe("aus dem Lager gedeckt");
    expect(deckungText({ deckung: "eingeplant", eingeplant_am: "2026-12-24" })).toBe("eingeplant am 24.12.2026, ans Lager");
    expect(deckungText({ deckung: null, eingeplant_am: null })).toBeNull();
    expect(verschiebenMengeText({ menge: 4, menge_fehlt: 4, einheit: "kg" })).toBe("4.00 kg ans Lager");
    expect(verschiebenMengeText({ menge: 6, menge_fehlt: 2, einheit: "kg" })).toContain("davon 2.00 kg für diese Zeile");
    expect(verschiebenMengeText({ menge: 6, menge_fehlt: 2, einheit: "kg" }, 2)).toBe("6.00 kg ans Lager");
    expect(verschiebenMengeText({ menge: 0, menge_fehlt: 0, einheit: "kg" })).toBe("schon gedeckt, nichts zu produzieren");
  });
});
