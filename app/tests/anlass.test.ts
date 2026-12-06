import { describe, expect, it } from "vitest";
import { ERFASSEN_LEER, dezimal, erfassenAufruf, komponenteAufruf, komponenteSuchen, kopieVorschlag, fehlerText, ganzzahl, gerichteNachGang, hinweiseGruppieren, kopfAus, kopfUpdate, nachRubrik, rezeptHref, rezeptSlugs, serviceVorschlag, statusLabel, zeitraum, type Anlass, type KartenPosition, type LinieGericht } from "../lib/anlass";
import { formatDatum } from "../lib/format";

const anlass: Anlass = {
  id: "a", nummer: "W-2026-01", name: "Spengler Cup", kunde: null, datum: "2026-12-26", datum_bis: "2026-12-31", ort: "Davos",
  gaeste: 550, vorlauf_tage: 1, saison_id: "s", status: "bestaetigt", betrieb: "catering", angebotsform: "buffet", bemerkung: "Anlieferung klären",
  produktion: "wellen", sicherheitskontrolle: false,
};

describe("Kopf", () => {
  it("Hin und zurück ohne Änderung", () => {
    expect(kopfUpdate(kopfAus(anlass))).toEqual({
      update: {
        nummer: "W-2026-01", name: "Spengler Cup", kunde: null, datum: "2026-12-26", datum_bis: "2026-12-31", ort: "Davos", gaeste: 550,
        vorlauf_tage: 1, saison_id: "s", status: "bestaetigt", betrieb: "catering", angebotsform: "buffet", bemerkung: "Anlieferung klären",
        produktion: "wellen", sicherheitskontrolle: false,
      },
    });
  });
  it("prüft Pflichtfeld, Vorlauf, Gäste, Datum bis und Status", () => {
    const k = kopfAus(anlass);
    expect(kopfUpdate({ ...k, name: " " })).toHaveProperty("fehler");
    expect(kopfUpdate({ ...k, vorlauf_tage: "" })).toHaveProperty("fehler");
    expect(kopfUpdate({ ...k, gaeste: "0" })).toHaveProperty("fehler");
    expect(kopfUpdate({ ...k, datum_bis: "2026-12-01" })).toHaveProperty("fehler");
    expect(kopfUpdate({ ...k, status: "offerte" })).toHaveProperty("fehler");
    expect(kopfUpdate({ ...k, gaeste: "", saison_id: "" })).toMatchObject({ update: { gaeste: null, saison_id: null } });
    expect(kopfUpdate({ ...k, produktion: "x" })).toHaveProperty("fehler");
  });
  it("ein Kleinanlass hat keine Saison", () => {
    expect(kopfUpdate({ ...kopfAus(anlass), produktion: "anlass" })).toMatchObject({ update: { produktion: "anlass", saison_id: null } });
  });
});

describe("Eingaben", () => {
  it("ganze Zahl und Dezimalzahl", () => {
    expect(ganzzahl("550", 0, 100000)).toBe(550);
    expect(ganzzahl("", 0, 10)).toBeNull();
    expect(ganzzahl("1.5", 0, 10)).toBeUndefined();
    expect(ganzzahl("11", 0, 10)).toBeUndefined();
    expect(dezimal("12,5")).toBe(12.5);
    expect(dezimal("")).toBeNull();
    expect(dezimal("1.234")).toBeUndefined();
    expect(dezimal("-1")).toBeUndefined();
  });
});

describe("Anzeige", () => {
  it("Zeitraum, Status, Gänge, Rubriken", () => {
    expect(zeitraum("2026-12-26", "2026-12-31", formatDatum)).toBe("26.12.2026–31.12.2026");
    expect(zeitraum("2026-12-26", "2026-12-26", formatDatum)).toBe("26.12.2026");
    expect(zeitraum(null, null, formatDatum)).toBe("[Datum]");
    expect(statusLabel("bestaetigt")).toBe("Bestätigt");
    const g = (id: string, gang: string, reihenfolge: number) => ({ id, gang, reihenfolge }) as LinieGericht;
    expect(gerichteNachGang([g("d", "Dessert", 3), g("v", "Vorspeise", 1), g("w", "Vorspeise", 2)]).map((x) => [x.gang, x.gerichte.map((y) => y.id)])).toEqual([
      ["Vorspeise", ["v", "w"]],
      ["Dessert", ["d"]],
    ]);
    const p = (id: string, rubrik: string | null, reihenfolge: number) => ({ id, rubrik, reihenfolge }) as KartenPosition;
    expect(nachRubrik([p("b", "Snacks", 2), p("a", "Süssgetränke", 1), p("c", "Süssgetränke", 3), p("d", null, 4)]).map((x) => [x.rubrik, x.positionen.map((y) => y.id)])).toEqual([
      ["Süssgetränke", ["a", "c"]],
      ["Snacks", ["b"]],
      ["Ohne Rubrik", ["d"]],
    ]);
  });
  it("Datenbankmeldungen", () => {
    expect(fehlerText({ code: "23503", message: 'violates foreign key constraint "service_menuelinie_id_fkey"' })).toMatch(/Services umstellen/);
    expect(fehlerText({ code: "23505", message: 'duplicate key "anlass_nummer_key"' })).toBe("Diese Anlassnummer gibt es schon.");
  });
});

describe("Rezept-Link", () => {
  it("ordnet Komponenten über das Rezept dem Slug zu, ohne Rezept kein Eintrag", () => {
    const m = rezeptSlugs(
      [{ id: "k1", rezept_id: "r1" }, { id: "k2", rezept_id: null }, { id: "k3", rezept_id: "fehlt" }],
      [{ id: "r1", slug: "bunter-blattsalat" }],
    );
    expect([...m]).toEqual([["k1", "bunter-blattsalat"]]);
  });
  it("baut die Adresse der Rezeptkarte, ohne Slug null", () => {
    expect(rezeptHref("croûtons & co")).toBe("/rezepte/?r=cro%C3%BBtons%20%26%20co");
    expect(rezeptHref(undefined)).toBeNull();
    expect(rezeptHref("")).toBeNull();
  });
});

describe("Service-Vorschlag", () => {
  it("erster Service übernimmt Datum und Gäste des Anlasses (Kleinanlass ohne Spiele)", () => {
    expect(serviceVorschlag({ datum: "2026-12-05", gaeste: 33 }, [])).toEqual({ datum: "2026-12-05", gaeste: "33" });
  });
  it("ohne Angaben im Anlass bleiben die Felder leer", () => {
    expect(serviceVorschlag({ datum: null as unknown as string, gaeste: null }, [])).toEqual({ datum: "", gaeste: "" });
  });
  it("weitere Services übernehmen die Gäste des letzten, aber kein Datum", () => {
    const s = [{ gaeste: 550, reihenfolge: 1 }, { gaeste: 480, reihenfolge: 2 }];
    expect(serviceVorschlag({ datum: "2026-12-26", gaeste: 550 }, s)).toEqual({ datum: "", gaeste: "480" });
  });
});

describe("Anlass erfassen", () => {
  const leer = { ...ERFASSEN_LEER, name: " Weihnachtsessen ", datum: "2026-12-18", gaeste: "40" };
  it("leer beginnen: Kleinanlass ohne Saison, Kunde und Ort nur wenn erfasst", () => {
    expect(erfassenAufruf(leer)).toEqual({
      fn: "anlass_anlegen",
      args: { p_name: "Weihnachtsessen", p_datum: "2026-12-18", p_gaeste: 40, p_produktion: "anlass", p_status: "bestaetigt" },
    });
    expect(erfassenAufruf({ ...leer, kunde: "Muster AG", ort: " Zug " })).toMatchObject({ args: { p_kunde: "Muster AG", p_ort: "Zug" } });
  });
  it("in Wellen nur mit Saison", () => {
    expect(erfassenAufruf({ ...leer, produktion: "wellen" })).toHaveProperty("fehler");
    expect(erfassenAufruf({ ...leer, produktion: "wellen", saison_id: "s" })).toMatchObject({ args: { p_produktion: "wellen", p_saison: "s" } });
  });
  it("prüft Name, Datum, Gäste und Status", () => {
    expect(erfassenAufruf({ ...leer, name: "" })).toHaveProperty("fehler");
    expect(erfassenAufruf({ ...leer, datum: "" })).toHaveProperty("fehler");
    expect(erfassenAufruf({ ...leer, gaeste: "" })).toHaveProperty("fehler");
    expect(erfassenAufruf({ ...leer, gaeste: "0" })).toHaveProperty("fehler");
    expect(erfassenAufruf({ ...leer, status: "durchgefuehrt" })).toHaveProperty("fehler");
  });
  it("kopieren: Gäste leer = wie Vorlage", () => {
    expect(erfassenAufruf({ ...leer, vorlage: "v", gaeste: "" })).toEqual({
      fn: "anlass_kopieren",
      args: { p_quelle: "v", p_name: "Weihnachtsessen", p_datum: "2026-12-18", p_status: "bestaetigt" },
    });
    expect(erfassenAufruf({ ...leer, vorlage: "v" })).toMatchObject({ fn: "anlass_kopieren", args: { p_gaeste: 40 } });
  });
  it("Vorschlag beim Kopieren ohne Datum im Namen", () => {
    expect(kopieVorschlag({ id: "a", name: "Adventsapéro Gut Altstad 8.12.", gaeste: 60 })).toEqual({ vorlage: "a", name: "Adventsapéro Gut Altstad", gaeste: "60" });
    expect(kopieVorschlag({ id: "a", name: "TAG Heuer Cocktail Zürich", gaeste: null })).toEqual({ vorlage: "a", name: "TAG Heuer Cocktail Zürich", gaeste: "" });
  });
});

describe("Komponente hinzufügen", () => {
  const liste = [
    { id: "1", name: "Sauce Hollandaise", kategorie: "Sauce" },
    { id: "2", name: "Hollandaise", kategorie: "Sauce" },
    { id: "3", name: "Rindsfilet", kategorie: "Fleisch" },
  ];
  it("sucht nach allen Wörtern, kürzere Namen zuerst", () => {
    expect(komponenteSuchen(liste, "holland").map((k) => k.id)).toEqual(["2", "1"]);
    expect(komponenteSuchen(liste, "sauce holl").map((k) => k.id)).toEqual(["1"]);
    expect(komponenteSuchen(liste, " ")).toEqual([]);
  });
  const f = { modus: "bestehend" as const, komponenteId: "3", name: "", kategorie: "", menge: "120", einheit: "g" };
  it("bestehende Komponente mit Menge", () => {
    expect(komponenteAufruf("lg", f)).toEqual({ args: { p_linie_gericht: "lg", p_komponente: "3", p_menge: 120, p_einheit: "g" } });
    expect(komponenteAufruf("lg", { ...f, menge: "" })).toEqual({ args: { p_linie_gericht: "lg", p_komponente: "3", p_einheit: "g" } });
    expect(komponenteAufruf("lg", { ...f, komponenteId: "" })).toHaveProperty("fehler");
    expect(komponenteAufruf("lg", { ...f, menge: "1.234" })).toHaveProperty("fehler");
    expect(komponenteAufruf("lg", { ...f, einheit: "kg" })).toHaveProperty("fehler");
  });
  it("neue Komponente braucht Name und Kategorie", () => {
    const neu = { ...f, modus: "neu" as const, komponenteId: "", name: " Kürbissauce ", kategorie: "Sauce", einheit: "ml", menge: "40" };
    expect(komponenteAufruf("lg", neu)).toEqual({ args: { p_linie_gericht: "lg", p_neu_name: "Kürbissauce", p_neu_kategorie: "Sauce", p_menge: 40, p_einheit: "ml" } });
    expect(komponenteAufruf("lg", { ...neu, name: "" })).toHaveProperty("fehler");
    expect(komponenteAufruf("lg", { ...neu, kategorie: "" })).toHaveProperty("fehler");
  });
});

describe("hinweiseGruppieren", () => {
  const h = (code: string, rang: number, bezug: string | null) => ({ code, farbe: "gelb", text: `Regel ${code}`, bezug, rang });
  it("fasst je Regel zusammen, sortiert nach Rang, kürzt die Beispiele", () => {
    const g = hinweiseGruppieren(
      [h("zuteilung_offen", 8, "Pesto"), h("service_ohne_datum", 2, "Service"), h("zuteilung_offen", 8, "Butter"), h("zuteilung_offen", 8, "Dill")],
      2,
    );
    expect(g).toEqual([
      { code: "service_ohne_datum", farbe: "gelb", text: "Regel service_ohne_datum", anzahl: 1, beispiele: ["Service"], weitere: 0 },
      { code: "zuteilung_offen", farbe: "gelb", text: "Regel zuteilung_offen", anzahl: 3, beispiele: ["Butter", "Dill"], weitere: 1 },
    ]);
  });
  it("ohne Bezug keine Beispiele", () => {
    expect(hinweiseGruppieren([h("anlass_ohne_service", 1, null)])[0]).toMatchObject({ anzahl: 1, beispiele: [], weitere: 0 });
  });
});
