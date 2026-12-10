import { describe, expect, it } from "vitest";
import { anlaesseFuer, anteile, fertig, gruppieren, nichtProduziertText, passHref, standDetail, standKopf, type StandSumme, type StandZeile } from "../lib/anlass-stand";

const summe = (x: Partial<StandSumme>): StandSumme => ({
  anlass_id: "a", anlass: "Anlass", datum: "2026-12-20", datum_bis: null, status: "bestaetigt", produktion: "anlass",
  zu_produzieren: 0, produziert: 0, teilweise: 0, offen: 0, vor_ort: 0, lager: 0, zukauf: 0, herleitung: null, ...x,
});
const zeile = (komponente: string, stand: string, kategorie = "Sauce"): StandZeile => ({
  anlass_id: "a", komponente_id: komponente, kategorie, komponente, menge: 1, einheit: "kg", art: "ok", stand, produziert_am: null, wellen_text: null, herleitung: null,
});

describe("Stand pro Anlass", () => {
  it("Kopf und Detail aus den Zahlen der Datenbank", () => {
    const s = summe({ zu_produzieren: 200, produziert: 33, teilweise: 4, offen: 163 });
    expect(standKopf(s)).toBe("33 von 200 produziert");
    expect(standDetail(s)).toBe("4 teilweise · 163 noch offen");
    expect(fertig(s)).toBe(false);
    expect(standKopf(summe({ zukauf: 3 }))).toBe("Nichts zu produzieren");
    expect(fertig(summe({ zu_produzieren: 5, produziert: 5 }))).toBe(true);
  });

  it("Zukauf, Lager und vor Ort stehen separat", () => {
    expect(nichtProduziertText(summe({ vor_ort: 18, lager: 1, zukauf: 37 }))).toBe("Nicht in der Produktion: 18 vor Ort · 1 aus dem Lager · 37 Zukauf");
    expect(nichtProduziertText(summe({}))).toBe("");
  });

  it("Anteile des Balkens ergeben 100", () => {
    const a = anteile(summe({ zu_produzieren: 4, produziert: 1, teilweise: 1, offen: 2 }));
    expect(a).toEqual({ produziert: 25, teilweise: 25, offen: 50 });
    expect(anteile(summe({}))).toEqual({ produziert: 0, teilweise: 0, offen: 0 });
  });

  it("kommende: ohne Archiv und ohne Anlässe, die nichts zu produzieren haben; nach Datum", () => {
    const liste = [
      summe({ anlass_id: "spaet", datum: "2027-01-18", zu_produzieren: 5 }),
      summe({ anlass_id: "alt", status: "durchgefuehrt", zu_produzieren: 5 }),
      summe({ anlass_id: "zukauf", zukauf: 3 }),
      summe({ anlass_id: "frueh", datum: "2026-12-13", zu_produzieren: 2 }),
      summe({ anlass_id: "ohne", datum: null, zu_produzieren: 1 }),
    ];
    expect(anlaesseFuer(liste, false).map((s) => s.anlass_id)).toEqual(["frueh", "spaet", "ohne"]);
    expect(anlaesseFuer(liste, true)).toHaveLength(5);
  });

  it("gruppiert: zuerst, was noch zu produzieren ist; leere Gruppen fallen weg", () => {
    const g = gruppieren([zeile("Jus", "produziert"), zeile("Brot", "zukauf"), zeile("Gratin", "offen", "Beilage"), zeile("Aioli", "offen")]);
    expect(g.map((x) => x.titel)).toEqual(["Noch zu produzieren", "Produziert", "Zukauf"]);
    expect(g[0].zeilen.map((z) => z.komponente)).toEqual(["Gratin", "Aioli"]);
  });

  it("Küchenpass: Kleinanlass direkt, Wellen-Anlass in die Saison", () => {
    expect(passHref({ anlass_id: "x", produktion: "anlass" })).toBe("/kueche/?ansicht=anlaesse&anlass=x");
    expect(passHref({ anlass_id: "x", produktion: "wellen" })).toBe("/kueche/?ansicht=saison");
  });
});
