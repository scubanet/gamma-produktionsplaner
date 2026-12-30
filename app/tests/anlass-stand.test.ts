import { describe, expect, it } from "vitest";
import { anlaesseFuer, anteile, eingeplantText, einplanenHerkunft, fertig, gerichteNach, gerichteText, gruppieren, haltbarkeitText, nichtProduziertText, passHref, produktSuchen, sortieren, sortierungLesen, standDetail, standKopf, summeOhne, type StandSumme, type StandZeile } from "../lib/anlass-stand";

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
    const g = gruppieren(sortieren([zeile("Jus", "produziert"), zeile("Brot", "zukauf"), zeile("Gratin", "offen", "Beilage"), zeile("Aioli", "offen")], "kategorie"));
    expect(g.map((x) => x.titel)).toEqual(["Noch zu produzieren", "Produziert", "Zukauf"]);
    expect(g[0].zeilen.map((z) => z.komponente)).toEqual(["Gratin", "Aioli"]);
  });

  it("Küchenpass: Kleinanlass direkt, Wellen-Anlass in die Saison", () => {
    expect(passHref({ anlass_id: "x", produktion: "anlass" })).toBe("/kueche/?ansicht=anlaesse&anlass=x");
    expect(passHref({ anlass_id: "x", produktion: "wellen" })).toBe("/kueche/?ansicht=saison");
  });
});

describe("Stand pro Anlass: Einplanen", () => {
  const z = (x: Partial<StandZeile>): StandZeile => ({ ...zeile("Jus", "offen"), ...x });
  const klein = { anlass_id: "k", anlass: "TAG Heuer", produktion: "anlass" };
  const wellen = { anlass_id: "w", anlass: "Spengler Cup", produktion: "wellen" };

  it("Kleinanlass: direkt am Anlass; nur offen oder teilweise", () => {
    expect(einplanenHerkunft(z({}), klein)).toEqual({ art: "anlass", anlassId: "k", anlass: "TAG Heuer" });
    expect(einplanenHerkunft(z({ stand: "teilweise" }), klein)).not.toBeNull();
    expect(einplanenHerkunft(z({ stand: "produziert" }), klein)).toBeNull();
    expect(einplanenHerkunft(z({ stand: "zukauf" }), klein)).toBeNull();
  });

  it("Wellen-Anlass: erste offene Welle; ohne Welle kein Termin", () => {
    expect(einplanenHerkunft(z({ saison_id: "s", einplanen_welle: 2 }), wellen)).toEqual({ art: "welle", saisonId: "s", welle: 2 });
    expect(einplanenHerkunft(z({ saison_id: "s", einplanen_welle: null }), wellen)).toBeNull();
  });

  it("zeigt den eingeplanten Tag nur, solange noch etwas zu produzieren ist", () => {
    const d = (iso: string) => iso.split("-").reverse().join(".");
    expect(eingeplantText(z({ eingeplant_am: "2026-12-12" }), d)).toBe("eingeplant am 12.12.2026");
    expect(eingeplantText(z({ stand: "produziert", eingeplant_am: "2026-12-12" }), d)).toBeNull();
  });
});

describe("haltbarkeitText", () => {
  const basis = { anlass_id: "a", komponente_id: "k", kategorie: null, komponente: "X", menge: 1, einheit: "kg", art: "ok", produziert_am: null, wellen_text: null, herleitung: null };
  it("System, Lagerung und Tage", () => {
    expect(haltbarkeitText({ ...basis, stand: "offen", system: ["SV"], lagerung: "0–2 °C", haltbarkeit_tage: 21 })).toBe("SV · 0–2 °C · 21 Tage haltbar");
  });
  it("TK nicht doppelt, ein Tag in der Einzahl", () => {
    expect(haltbarkeitText({ ...basis, stand: "produziert", system: ["TK"], lagerung: "TK", haltbarkeit_tage: 180 })).toBe("TK · 180 Tage haltbar");
    expect(haltbarkeitText({ ...basis, stand: "offen", system: ["Frisch"], lagerung: "0–2 °C", haltbarkeit_tage: 1 })).toBe("Frisch · 0–2 °C · 1 Tag haltbar");
  });
  it("Platzhalter nur bei Eigenproduktion", () => {
    expect(haltbarkeitText({ ...basis, stand: "offen", system: [], lagerung: "0–2 °C", haltbarkeit_tage: null })).toBe("0–2 °C · [Haltbarkeit]");
    expect(haltbarkeitText({ ...basis, stand: "zukauf", system: [], lagerung: "TK", haltbarkeit_tage: null })).toBe("TK");
    expect(haltbarkeitText({ ...basis, stand: "offen", system: [], lagerung: null, haltbarkeit_tage: null })).toBeNull();
  });
});

describe("Summe ohne Patisserie", () => {
  it("zählt wie die View, nur über die übrigen Zeilen", () => {
    const s = summe({ zu_produzieren: 4, produziert: 2, offen: 2, zukauf: 1, herleitung: "DB" });
    // Von Hand: übrig 1 produziert, 1 offen, 1 Zukauf; weggelassen 2 Patisserie → 1 + 0 + 1 = 2 zu produzieren.
    const r = summeOhne(s, [zeile("x", "produziert"), zeile("y", "offen"), zeile("z", "zukauf")], 2);
    expect([r.zu_produzieren, r.produziert, r.teilweise, r.offen, r.zukauf]).toEqual([2, 1, 0, 1, 1]);
    expect(r.herleitung).toBe("1 produziert + 0 teilweise + 1 offen = 2 Komponenten zu produzieren; nicht gezählt: 0 vor Ort, 0 aus dem Lager, 1 Zukauf; ohne 2 Patisserie");
  });
  it("ohne weggelassene Zeilen bleibt die Summe der Datenbank", () => {
    const s = summe({ zu_produzieren: 1, offen: 1, herleitung: "DB" });
    expect(summeOhne(s, [zeile("x", "offen")], 0)).toBe(s);
  });

  it("Gericht pro Komponente: alle Gerichte des Anlasses, nicht wenn es gleich heisst", () => {
    const g = gerichteNach([
      { anlass_id: "a", komponente_id: "Fenchel", gerichte: ["Rigatoni mit Salsiccia", "Fenchelsalat"] },
      { anlass_id: "b", komponente_id: "Fenchel", gerichte: ["Suppe"] },
      { anlass_id: "a", komponente_id: "Geschmorter Fenchel", gerichte: ["Geschmorter Fenchel"] },
    ]);
    expect(gerichteText(zeile("Fenchel", "offen", "Basiskomponenten"), g)).toBe("Für: Rigatoni mit Salsiccia · Fenchelsalat");
    expect(gerichteText(zeile("Geschmorter Fenchel", "offen"), g)).toBeNull();
    expect(gerichteText(zeile("Jus", "offen"), g)).toBeNull();
  });
});

describe("Produkte sortieren und suchen", () => {
  const jus = { ...zeile("Jus", "offen"), haltbarkeit_tage: 90, lagerung: "TK", eingeplant_am: "2027-01-05" };
  const gratin = { ...zeile("Gratin", "teilweise", "Beilage"), haltbarkeit_tage: 21, lagerung: "0–2 °C", eingeplant_am: "2027-01-04" };
  const aepfel = { ...zeile("Äpfel", "produziert", "Dessert"), haltbarkeit_tage: 3, lagerung: "0–2 °C", eingeplant_am: "2027-01-01" };
  const brot = zeile("Brot", "zukauf", "Zukauf");
  const alle = [jus, gratin, aepfel, brot];
  const g = gerichteNach([
    { anlass_id: "a", komponente_id: "Jus", gerichte: ["Kalbsbraten"] },
    { anlass_id: "a", komponente_id: "Gratin", gerichte: ["Kalbsbraten", "Lachs"] },
    { anlass_id: "a", komponente_id: "Äpfel", gerichte: ["Apfelkuchen"] },
  ]);
  const namen = (z: StandZeile[]) => z.map((x) => x.komponente);

  it("nach jedem Kriterium; ohne Angabe zuletzt, bei Gleichstand nach Name", () => {
    expect(namen(sortieren(alle, "kategorie", g))).toEqual(["Gratin", "Äpfel", "Jus", "Brot"]);
    expect(namen(sortieren(alle, "name", g))).toEqual(["Äpfel", "Brot", "Gratin", "Jus"]);
    expect(namen(sortieren(alle, "gericht", g))).toEqual(["Äpfel", "Gratin", "Jus", "Brot"]);
    expect(namen(sortieren(alle, "haltbarkeit", g))).toEqual(["Äpfel", "Gratin", "Jus", "Brot"]);
    expect(namen(sortieren(alle, "lagerung", g))).toEqual(["Äpfel", "Gratin", "Jus", "Brot"]);
    // Äpfel sind schon produziert: ihr alter Termin zählt nicht mehr.
    expect(namen(sortieren(alle, "eingeplant", g))).toEqual(["Gratin", "Jus", "Äpfel", "Brot"]);
  });

  it("sucht in Name, Kategorie und Gericht", () => {
    expect(namen(produktSuchen(alle, "apfel", g))).toEqual(["Äpfel"]);
    expect(namen(produktSuchen(alle, "kalbsbraten", g))).toEqual(["Jus", "Gratin"]);
    expect(namen(produktSuchen(alle, "beilage", g))).toEqual(["Gratin"]);
    expect(produktSuchen(alle, "", g)).toHaveLength(4);
  });

  it("unbekannte gemerkte Wahl ergibt Kategorie", () => {
    expect(sortierungLesen("name")).toBe("name");
    expect(sortierungLesen("xyz")).toBe("kategorie");
    expect(sortierungLesen(null)).toBe("kategorie");
  });
});
