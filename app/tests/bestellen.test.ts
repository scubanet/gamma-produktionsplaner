import { describe, expect, it } from "vitest";
import {
  abgehaktBereinigen, zuBestellen, bestellschlussHinweis, bestellwegLabel, katalogTreffer, kopierText, leeresFormular, mailLink, mengeLesen, mengeText, nachLieferant, positionDaten, shopLink,
  type BestellLieferant, type KatalogArtikel, type Position,
} from "../lib/bestellen";

const pos = (id: string, teil: Partial<Position> = {}): Position => ({
  id, bezeichnung: id, artikel_id: null, artikelnummer: null, menge: null, einheit: null, lieferant_id: null, bemerkung: null, kuerzel: null,
  erfasst_von: "u", erfasst_am: "2026-12-06T08:00:00Z", bestellung_id: null, ...teil,
});
const lief = (id: string, name: string, teil: Partial<BestellLieferant> = {}): BestellLieferant => ({
  id, name, bestellweg: null, shop_url: null, email: null, telefon: null, liefertage: [], bestellschluss_stunde: 12, aktiv: true, ...teil,
});
const rahm: KatalogArtikel = { id: "a1", name: "Rahm 35%", artikelnummer: "4711", einheit: "l", lieferant_id: "s" };

describe("Bestellen", () => {
  it("liest Mengen mit Komma oder Punkt; leer ist offen", () => {
    expect(mengeLesen("")).toBeNull();
    expect(mengeLesen("1,5")).toBe(1.5);
    expect(mengeLesen("2")).toBe(2);
    expect(mengeLesen("0")).toBeUndefined();
    expect(mengeLesen("-1")).toBeUndefined();
    expect(mengeLesen("zwei")).toBeUndefined();
  });

  it("prüft die Eingabe; Katalogartikel bringt Nummer und Lieferant mit", () => {
    expect(positionDaten(leeresFormular(), "")).toHaveProperty("fehler");
    expect(positionDaten({ ...leeresFormular(), bezeichnung: "Zitronen", menge: "x" }, "")).toHaveProperty("fehler");
    expect(positionDaten({ ...leeresFormular(), bezeichnung: " Zitronen ", menge: "3", einheit: "kg" }, "AB")).toEqual({
      daten: { bezeichnung: "Zitronen", artikel_id: null, artikelnummer: null, menge: 3, einheit: "kg", lieferant_id: null, bemerkung: null, kuerzel: "AB" },
    });
    const r = positionDaten({ ...leeresFormular(), artikel: rahm, einheit: "l" }, "");
    expect(r).toMatchObject({ daten: { bezeichnung: "Rahm 35%", artikel_id: "a1", artikelnummer: "4711", menge: null, lieferant_id: "s" } });
    // Gewählter Lieferant geht vor dem des Artikels.
    expect(positionDaten({ ...leeresFormular(), artikel: rahm, lieferant: "k" }, "")).toMatchObject({ daten: { lieferant_id: "k" } });
  });

  it("schreibt Mengen mit Platzhalter", () => {
    expect(mengeText({ menge: null, einheit: "kg" })).toBe("[Menge]");
    expect(mengeText({ menge: 1.5, einheit: "l" })).toBe("1,5 l");
    expect(mengeText({ menge: 4, einheit: null })).toBe("4");
  });

  it("gruppiert nach Lieferant, ohne Lieferant am Schluss", () => {
    const l = [lief("s", "Saviva"), lief("b", "Bianchi")];
    const g = nachLieferant([pos("1", { lieferant_id: "s" }), pos("2"), pos("3", { lieferant_id: "b" }), pos("4", { lieferant_id: "s", erfasst_am: "2026-12-06T07:00:00Z" })], l);
    expect(g.map((x) => [x.lieferant?.name ?? null, x.positionen.map((p) => p.id)])).toEqual([["Bianchi", ["3"]], ["Saviva", ["4", "1"]], [null, ["2"]]]);
  });

  it("macht Kopiertext und Mail", () => {
    const ps = [pos("Rahm 35%", { artikelnummer: "4711", menge: 5, einheit: "l" }), pos("Zitronen", { bemerkung: "Bio" })];
    expect(kopierText(ps)).toBe("4711\t5 l\tRahm 35%\n[Menge]\tZitronen\t(Bio)");
    expect(mailLink(lief("b", "Bianchi"), ps, "2026-12-06")).toBeNull();
    const m = mailLink(lief("b", "Bianchi", { email: "order@example.ch" }), ps, "2026-12-06")!;
    expect(m.startsWith("mailto:order%40example.ch?subject=")).toBe(true);
    expect(decodeURIComponent(m)).toContain("- 5 l Rahm 35% (Art. 4711)");
    expect(decodeURIComponent(m)).toContain("06.12.2026");
  });

  it("lässt nur https als Shop-Link zu", () => {
    expect(shopLink("https://shop.bianchi.ch")).toBe("https://shop.bianchi.ch");
    expect(shopLink("http://x.ch")).toBeNull();
    expect(shopLink("javascript:alert(1)")).toBeNull();
    expect(shopLink(null)).toBeNull();
  });

  it("zeigt den Bestellschluss nur, wenn morgen ein Liefertag ist", () => {
    const sonntag = new Date(2026, 11, 6, 10); // Sonntag → morgen Montag (1)
    expect(bestellschlussHinweis({ liefertage: [1, 3], bestellschluss_stunde: 23 }, sonntag)).toBe("Bestellschluss heute 23 Uhr für Lieferung morgen");
    expect(bestellschlussHinweis({ liefertage: [2], bestellschluss_stunde: 23 }, sonntag)).toBeNull();
    expect(bestellschlussHinweis({ liefertage: [], bestellschluss_stunde: 23 }, sonntag)).toBeNull();
  });

  it("findet Katalogartikel ohne Umlaute und Gross-/Kleinschreibung, Wortanfang zuerst", () => {
    const k: KatalogArtikel[] = [
      { id: "1", name: "Sauerrahm", artikelnummer: null, einheit: null, lieferant_id: null },
      rahm,
      { id: "3", name: "Rüebli", artikelnummer: "99", einheit: "kg", lieferant_id: null },
    ];
    expect(katalogTreffer(k, "rahm").map((a) => a.id)).toEqual(["a1", "1"]);
    expect(katalogTreffer(k, "ruebli").map((a) => a.id)).toEqual(["3"]);
    expect(katalogTreffer(k, "99").map((a) => a.id)).toEqual(["3"]);
    expect(katalogTreffer(k, "RÜEB").map((a) => a.id)).toEqual(["3"]);
    expect(katalogTreffer(k, "r")).toEqual([]);
  });

  it("benennt den Bestellweg, unbekannt als Platzhalter", () => {
    expect(bestellwegLabel("webshop")).toBe("Webshop");
    expect(bestellwegLabel(null)).toBe("[Bestellweg]");
  });
});

describe("Abhaken beim Bestellen", () => {
  it("bestellt nur die abgehakten, ohne Häkchen alle", () => {
    const ps = [pos("a"), pos("b"), pos("c")];
    expect(zuBestellen(ps, new Set(["b"]))).toEqual({ positionen: [ps[1]], nurAbgehakt: true });
    expect(zuBestellen(ps, new Set())).toEqual({ positionen: ps, nurAbgehakt: false });
    // Häkchen einer anderen Gruppe zählt hier nicht.
    expect(zuBestellen(ps, new Set(["x"]))).toEqual({ positionen: ps, nurAbgehakt: false });
  });
  it("vergisst Häkchen von Positionen, die nicht mehr offen sind", () => {
    expect([...abgehaktBereinigen(new Set(["a", "weg"]), [pos("a"), pos("b")])]).toEqual(["a"]);
  });
});
