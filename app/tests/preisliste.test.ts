import { describe, expect, it } from "vitest";
import { OHNE, filtern, formAus, herkunftText, heuteZuerich, preisLesen, preisText, speichernDaten, type PreisZeile } from "../lib/preisliste";

const z = (id: string, teil: Partial<PreisZeile> = {}): PreisZeile => ({
  id, name: id, artikelnummer: null, einheit: "kg", gebinde_g: 1000, lieferant_id: null, lieferant: null, preisquelle: null, aktiv: true,
  preis_pro_einheit: null, gueltig_ab: null, quelle: null, vorher_preis: null, vorher_gueltig_ab: null, anzahl_preise: 0, ...teil,
});
const HEUTE = "2026-12-06";

describe("Preisliste", () => {
  it("filtert nach Suche, Lieferant und aktiv; Umlaute egal", () => {
    const zeilen = [
      z("Zwiebeln", { lieferant_id: "k", lieferant: "Keller Gemüse" }),
      z("Butter", { artikelnummer: "4711", lieferant_id: "b", lieferant: "Bianchi" }),
      z("Äpfel"),
      z("Alt", { aktiv: false }),
    ];
    expect(filtern(zeilen, { suche: "", lieferant: "", inaktive: false }).map((x) => x.name)).toEqual(["Äpfel", "Butter", "Zwiebeln"]);
    expect(filtern(zeilen, { suche: "", lieferant: "", inaktive: true })).toHaveLength(4);
    expect(filtern(zeilen, { suche: "apfel", lieferant: "", inaktive: false }).map((x) => x.name)).toEqual(["Äpfel"]);
    expect(filtern(zeilen, { suche: "4711", lieferant: "", inaktive: false }).map((x) => x.name)).toEqual(["Butter"]);
    expect(filtern(zeilen, { suche: "gemuse", lieferant: "", inaktive: false }).map((x) => x.name)).toEqual(["Zwiebeln"]);
    expect(filtern(zeilen, { suche: "", lieferant: OHNE, inaktive: false }).map((x) => x.name)).toEqual(["Äpfel"]);
    expect(filtern(zeilen, { suche: "", lieferant: "b", inaktive: false }).map((x) => x.name)).toEqual(["Butter"]);
  });

  it("zeigt Preis, Platzhalter und Herleitung mit Veränderung", () => {
    expect(preisText(null, "kg")).toBe("[Preis]");
    expect(preisText(12.5, "kg")).toBe("CHF 12.50 / kg");
    expect(herkunftText({ gueltig_ab: "2026-12-06", quelle: "Bianchi", preis_pro_einheit: 12.5, vorher_preis: 10 })).toBe("gültig ab 06.12.2026 · Bianchi · vorher CHF 10.00 (+25.0 %)");
    expect(herkunftText({ gueltig_ab: null, quelle: null, preis_pro_einheit: null, vorher_preis: null })).toBe("");
  });

  it("liest Beträge mit Komma, Punkt oder CHF", () => {
    expect(preisLesen("")).toBeNull();
    expect(preisLesen("12,50")).toBe(12.5);
    expect(preisLesen("CHF 12.50")).toBe(12.5);
    expect(preisLesen("12.–")).toBe(12);
    expect(preisLesen("1’250")).toBe(1250);
    expect(preisLesen("0")).toBeUndefined();
    expect(preisLesen("12.345")).toBeUndefined();
    expect(preisLesen("zwölf")).toBeUndefined();
  });

  it("neuer Artikel: kg mit 1000 g, Preis von Hand mit Datum", () => {
    const f = { ...formAus(null, HEUTE), name: " Rahm 35% ", einheit: "l", preis: "6.90" };
    expect(speichernDaten(f, HEUTE)).toEqual({
      daten: {
        artikel: { name: "Rahm 35%", einheit: "l", artikelnummer: null, lieferant_id: null, aktiv: true, gebinde_g: 1000 },
        preis: { gueltig_ab: HEUTE, preis_pro_einheit: 6.9, quelle: "von Hand" },
      },
    });
    expect(speichernDaten({ ...f, preis: "" }, HEUTE)).toMatchObject({ daten: { preis: null } });
    expect(speichernDaten({ ...f, name: "" }, HEUTE)).toHaveProperty("fehler");
    expect(speichernDaten({ ...f, einheit: " " }, HEUTE)).toHaveProperty("fehler");
  });

  it("bestehender Artikel: gleicher Preis gibt keinen Verlaufseintrag, neuer Preis schon", () => {
    const f = formAus(z("Butter", { preis_pro_einheit: 9.8, gueltig_ab: "2026-12-01", lieferant_id: "b" }), HEUTE);
    expect(f.preis).toBe("9.80");
    const gleich = speichernDaten(f, HEUTE);
    expect(gleich).toMatchObject({ daten: { preis: null } });
    expect("daten" in gleich && "gebinde_g" in gleich.daten.artikel).toBe(false);
    expect(speichernDaten({ ...f, preis: "10.20", quelle: "Rechnung 4711" }, HEUTE)).toMatchObject({
      daten: { preis: { gueltig_ab: HEUTE, preis_pro_einheit: 10.2, quelle: "Rechnung 4711" } },
    });
    expect(speichernDaten({ ...f, preis: "10.20", gueltigAb: "2026-12-24" }, HEUTE)).toHaveProperty("fehler");
    expect(speichernDaten({ ...f, preis: "10.20", gueltigAb: "2026-11-01" }, HEUTE)).toHaveProperty("fehler");
    expect(speichernDaten({ ...f, preis: "10.20", gueltigAb: "2026-12-01" }, HEUTE)).toHaveProperty("daten");
    expect(speichernDaten({ ...f, preis: "" }, HEUTE)).toHaveProperty("fehler");
  });

  it("heute in Zürich, auch kurz vor Mitternacht UTC", () => {
    expect(heuteZuerich(new Date("2026-12-06T23:30:00Z"))).toBe("2026-12-07");
  });
});
