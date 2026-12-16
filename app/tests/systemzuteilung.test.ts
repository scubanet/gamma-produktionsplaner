import { describe, expect, it } from "vitest";
import {
  istZukauf, statusAus, zukaufSetzen, postenAus, postenWechsel,
  fehlertext, filterAusAdresse, filtern, formularAus, haltbarkeitText, lagerartSetzen, hinweiseNachKomponente, lagerungText, leerAnzeige, sortieren, sperreAus, umschalten, updateAus,
  type Hinweis, type Zuteilung,
} from "../lib/systemzuteilung";

const z = (p: Partial<Zuteilung>): Zuteilung => ({
  id: "k1", kollektion_id: "c", kategorie: "Fleisch", lagerort_id: null, quelle_zeile: 5, name: "Rindsentrecote", cf_stufe: null,
  produktion: ["SV"], lager_0_2: true, lager_tk: false, lager_gedeckt: true, lager_tage: null, regeneration: ["Steamer"],
  bemerkung: null, hauptartikel_id: null, rezept_id: null, status: "ok", haltbarkeit_tage: 21, nur_vor_ort: false, lager_trocken: false, ab_lager: false, sauce_etikett: false, posten: "Küche", stueck_g: null, ...p,
});
const h = (p: Partial<Hinweis>): Hinweis => ({ komponente_id: "k1", kategorie: "Fleisch", name: "x", code: "c", farbe: "gelb", text: "t", ...p });

describe("Formular", () => {
  it("Hin und zurück ohne Änderung", () => {
    const r = updateAus(formularAus(z({ lager_tage: 5, cf_stufe: 2, bemerkung: "Annahme" })));
    expect(r).toEqual({
      update: { name: "Rindsentrecote", ab_lager: false, sauce_etikett: false, kategorie: "Fleisch", posten: "Küche", stueck_g: null, produktion: ["SV"], lager_0_2: true, lager_tk: false, lager_trocken: false, lager_tage: 5, regeneration: ["Steamer"], cf_stufe: 2, bemerkung: "Annahme" },
    });
  });

  it("leere Felder werden null", () => {
    const r = updateAus({ ...formularAus(z({})), lager_tage: " ", cf_stufe: "", bemerkung: "  " });
    expect(r).toMatchObject({ update: { lager_tage: null, cf_stufe: null, bemerkung: null } });
  });

  it("lehnt ungültige Tage ab, statt zu raten", () => {
    for (const t of ["-1", "0", "2.5", "drei", "99999999999"]) expect(updateAus({ ...formularAus(z({})), lager_tage: t })).toHaveProperty("fehler");
    expect(updateAus({ ...formularAus(z({})), lager_tage: "1" })).toMatchObject({ update: { lager_tage: 1 } });
    expect(updateAus({ ...formularAus(z({})), cf_stufe: "6" })).toHaveProperty("fehler");
  });

  it("Name umbenennen (Leerzeichen bereinigt), leerer Name abgelehnt", () => {
    expect(updateAus({ ...formularAus(z({})), name: "  Rinds-Entrecôte   am Stück " })).toMatchObject({ update: { name: "Rinds-Entrecôte am Stück" } });
    expect(updateAus({ ...formularAus(z({})), name: "   " })).toHaveProperty("fehler");
  });

  it("Stückgewicht: Gramm über 0, Komma erlaubt, leer = unbekannt", () => {
    expect(updateAus({ ...formularAus(z({})), stueck_g: "40" })).toMatchObject({ update: { stueck_g: 40 } });
    expect(updateAus({ ...formularAus(z({})), stueck_g: "12,5" })).toMatchObject({ update: { stueck_g: 12.5 } });
    expect(updateAus({ ...formularAus(z({})), stueck_g: " " })).toMatchObject({ update: { stueck_g: null } });
    for (const t of ["0", "-3", "vierzig"]) expect(updateAus({ ...formularAus(z({})), stueck_g: t })).toHaveProperty("fehler");
    expect(formularAus(z({ stueck_g: 40 })).stueck_g).toBe("40");
  });

  it("Lagerware ein- und ausschalten", () => {
    expect(updateAus({ ...formularAus(z({})), ab_lager: true })).toMatchObject({ update: { ab_lager: true } });
    expect(formularAus(z({ ab_lager: true })).ab_lager).toBe(true);
    expect(updateAus({ ...formularAus(z({})), sauce_etikett: true })).toMatchObject({ update: { sauce_etikett: true } });
    expect(formularAus(z({ sauce_etikett: true })).sauce_etikett).toBe(true);
  });

  it("Zukauf ein- und ausschalten über die CF-Stufe", () => {
    const f = formularAus(z({ cf_stufe: 2 }));
    expect(statusAus(f)).toBe("ok");
    const an = zukaufSetzen(f, true);
    expect(an).toMatchObject({ cf_stufe: "4", produktion: ["SV"] });
    expect(istZukauf(an) && statusAus(an)).toBe("Zukauf");
    expect(zukaufSetzen({ ...f, cf_stufe: "5" }, true).cf_stufe).toBe("5");
    expect(zukaufSetzen(an, false).cf_stufe).toBe("");
    expect(zukaufSetzen(f, false).cf_stufe).toBe("2");
    expect(statusAus({ cf_stufe: "", produktion: [] })).toBe("offen");
  });

  it("Kategorie wechseln, leere Kategorie abgelehnt", () => {
    expect(updateAus({ ...formularAus(z({})), kategorie: "Sauce" })).toMatchObject({ update: { kategorie: "Sauce" } });
    expect(updateAus({ ...formularAus(z({})), kategorie: "" })).toHaveProperty("fehler");
  });

  it("Codes ein- und ausschalten in Stammreihenfolge, ohne Doppelte", () => {
    const r = ["FNG", "SF", "SV"];
    expect(umschalten(["SV"], "FNG", true, r)).toEqual(["FNG", "SV"]);
    expect(umschalten(["FNG", "SV"], "SV", true, r)).toEqual(["FNG", "SV"]);
    expect(umschalten(["FNG", "SV"], "FNG", false, r)).toEqual(["SV"]);
  });
});

describe("Anzeige", () => {
  it("Lagerung als Text", () => {
    expect(lagerungText(z({ lager_tage: 5 }))).toBe("0–2 °C, 5 Tage");
    expect(lagerungText(z({ lager_0_2: false, lager_gedeckt: false }))).toBe("–");
    expect(lagerungText(z({ lager_0_2: false, lager_gedeckt: false, lager_tk: true }))).toBe("TK");
    expect(lagerungText(z({ lager_0_2: false, lager_gedeckt: false, lager_trocken: true, lager_tage: 90 }))).toBe("Economat, 90 Tage");
    // Trocken schliesst 0–2 °C und TK aus, in beide Richtungen.
    const f = formularAus(z({ lager_tk: true }));
    expect(lagerartSetzen(f, "lager_trocken", true)).toMatchObject({ lager_trocken: true, lager_0_2: false, lager_tk: false });
    expect(lagerartSetzen({ ...f, lager_0_2: false, lager_tk: false, lager_trocken: true }, "lager_tk", true)).toMatchObject({ lager_trocken: false, lager_tk: true });
    expect(lagerartSetzen(f, "lager_tk", false)).toMatchObject({ lager_tk: false, lager_0_2: true });
    expect(fehlertext({ code: "23514", message: 'violates check constraint "komponente_lager_trocken_check"' })).toMatch(/Economat/);
  });

  it("Datenbankmeldungen verständlich", () => {
    expect(fehlertext({ code: "23514", message: 'violates check constraint "komponente_lager_tage_check"' })).toBe("Lagerung Tage: ab 1 Tag, oder leer lassen.");
    expect(fehlertext({ code: "22003", message: "integer out of range" })).toBe("Zahl zu gross.");
    expect(fehlertext({ code: "23514", message: "Unbekannte Regenerationsart: X" })).toBe("Unbekannte Regenerationsart: X");
  });
});

describe("Filter und Sortierung", () => {
  const zeilen = [
    z({ id: "a", name: "Zander", kategorie: "Fisch", quelle_zeile: 9 }),
    z({ id: "b", name: "Apfelstrudel", kategorie: "Dessert", status: "Zukauf", quelle_zeile: 3 }),
    z({ id: "c", name: "Rindsentrecote", kategorie: "Fleisch", status: "offen", quelle_zeile: 2, bemerkung: "Annahme Systemzuteilung" }),
  ];
  const hw = hinweiseNachKomponente([h({ komponente_id: "a", farbe: "rot" }), h({ komponente_id: "c" })]);
  const leer = { kategorie: "", status: "", hinweis: "" as const, suche: "" };

  it("filtert nach Hinweis, Status, Kategorie und Suche", () => {
    expect(filtern(zeilen, hw, { ...leer, hinweis: "rot" }).map((x) => x.id)).toEqual(["a"]);
    expect(filtern(zeilen, hw, { ...leer, hinweis: "gelb" }).map((x) => x.id)).toEqual(["c"]);
    expect(filtern(zeilen, hw, { ...leer, hinweis: "ohne" }).map((x) => x.id)).toEqual(["b"]);
    expect(filtern(zeilen, hw, { ...leer, hinweis: "mit" }).map((x) => x.id).sort()).toEqual(["a", "c"]);
    expect(filtern(zeilen, hw, { ...leer, bedarf: true }, new Set(["c"])).map((x) => x.id)).toEqual(["c"]);
    expect(filtern(zeilen, hw, { ...leer, bedarf: true }, null)).toHaveLength(3);
    expect(filterAusAdresse("?status=offen&hinweis=mit&bedarf=1")).toEqual({ status: "offen", hinweis: "mit", bedarf: true });
    expect(filterAusAdresse("?status=kaputt&hinweis=x")).toEqual({});
    expect(filtern(zeilen, hw, { ...leer, status: "Zukauf" }).map((x) => x.id)).toEqual(["b"]);
    expect(filtern(zeilen, hw, { ...leer, suche: "APFEL" }).map((x) => x.id)).toEqual(["b"]);
    expect(filtern(zeilen, hw, { ...leer, suche: "annahme" }).map((x) => x.id)).toEqual(["c"]);
    expect(filterAusAdresse("?status=ok&suche=Annahme")).toEqual({ status: "ok", suche: "Annahme" });
    expect(filtern(zeilen, hw, { ...leer, kategorie: "Fisch" }).map((x) => x.id)).toEqual(["a"]);
  });

  it("sortiert wie die Kategorienblätter, dann nach Excel-Zeile", () => {
    expect(sortieren(zeilen, ["Fleisch", "Fisch", "Dessert"]).map((x) => x.id)).toEqual(["c", "a", "b"]);
  });
});

describe("Leere Werte und Haltbarkeit", () => {
  it("[Platzhalter] wenn noch nicht erfasst, «–» wenn nicht zutreffend", () => {
    expect(leerAnzeige(z({ status: "offen" }), "Lagerung")).toBe("[Lagerung]");
    expect(leerAnzeige(z({ status: "ok" }), "CF")).toBe("[CF]");
    expect(leerAnzeige(z({ nur_vor_ort: true }), "Regeneration")).toBe("–");
    expect(leerAnzeige(z({ status: "Zukauf" }), "Produktion")).toBe("–");
    expect(leerAnzeige(z({ status: "Zukauf" }), "Regeneration")).toBe("[Regeneration]");
  });

  it("Haltbarkeit: Tage, vor Ort, Zukauf, offen", () => {
    expect(haltbarkeitText(z({}))).toBe("21 Tage");
    expect(haltbarkeitText(z({ haltbarkeit_tage: null, nur_vor_ort: true, status: "ok" }))).toBe("vor Ort");
    expect(haltbarkeitText(z({ haltbarkeit_tage: null, status: "Zukauf" }))).toBe("–");
    expect(haltbarkeitText(z({ haltbarkeit_tage: null, status: "offen" }))).toBe("[Haltbarkeit]");
  });
});

describe("Optimistische Sperre", () => {
  it("vergleicht alle bearbeitbaren Felder mit dem Stand beim Öffnen", () => {
    const b = sperreAus(z({ produktion: ["FNG", "Past."], regeneration: [], bemerkung: 'Sauce "hell"', lager_tage: null, cf_stufe: 2 }));
    expect(b).toEqual([
      { spalte: "name", op: "eq", wert: "Rindsentrecote" },
      { spalte: "ab_lager", op: "eq", wert: false },
      { spalte: "sauce_etikett", op: "eq", wert: false },
      { spalte: "kategorie", op: "eq", wert: "Fleisch" },
      { spalte: "posten", op: "eq", wert: "Küche" },
      { spalte: "produktion", op: "eq", wert: '{"FNG","Past."}' },
      { spalte: "regeneration", op: "eq", wert: "{}" },
      { spalte: "lager_0_2", op: "eq", wert: true },
      { spalte: "lager_tk", op: "eq", wert: false },
      { spalte: "lager_trocken", op: "eq", wert: false },
      { spalte: "lager_tage", op: "is", wert: null },
      { spalte: "cf_stufe", op: "eq", wert: 2 },
      { spalte: "bemerkung", op: "eq", wert: 'Sauce "hell"' },
      { spalte: "stueck_g", op: "is", wert: null },
    ]);
  });

  it("deckt jedes Feld ab, das gespeichert wird", () => {
    const r = updateAus(formularAus(z({})));
    if (!("update" in r)) throw new Error("kein Update");
    expect(sperreAus(z({})).map((x) => x.spalte).sort()).toEqual(Object.keys(r.update).sort());
  });

  it("maskiert Anführungszeichen in Codes", () => {
    expect(sperreAus(z({ produktion: ['a"b'] })).find((x) => x.spalte === "produktion")?.wert).toBe('{"a\\"b"}');
  });
});

describe("Posten (Küche/Patisserie)", () => {
  it("Formular liest und schreibt den Posten, Unbekanntes wird Küche", () => {
    expect(formularAus(z({ posten: "Patisserie" })).posten).toBe("Patisserie");
    expect(formularAus(z({ posten: null })).posten).toBe("Küche");
    expect(postenAus("Garde-manger")).toBe("Küche");
    expect(updateAus({ ...formularAus(z({})), posten: "Patisserie" })).toMatchObject({ update: { posten: "Patisserie" } });
  });

  it("Filter nach Posten, auch aus der Adresse", () => {
    const zeilen = [z({ id: "a", posten: "Patisserie" }), z({ id: "b", posten: "Küche" })];
    const f = { kategorie: "", status: "", hinweis: "" as const, suche: "" };
    expect(filtern(zeilen, new Map(), { ...f, posten: "Patisserie" }).map((x) => x.id)).toEqual(["a"]);
    expect(filtern(zeilen, new Map(), { ...f, posten: "" }).length).toBe(2);
    expect(filterAusAdresse("?posten=Patisserie")).toEqual({ posten: "Patisserie" });
    expect(filterAusAdresse("?posten=Bar")).toEqual({});
  });

  it("Mehrfachauswahl ändert nur gewählte mit anderem Posten", () => {
    const zeilen = [z({ id: "a", posten: "Patisserie" }), z({ id: "b" }), z({ id: "c" })];
    expect(postenWechsel(zeilen, new Set(["a", "b"]), "Patisserie")).toEqual(["b"]);
    expect(postenWechsel(zeilen, new Set(["a", "b"]), "Küche")).toEqual(["a"]);
  });

  it("Sperre prüft den Posten mit", () => {
    expect(sperreAus(z({ posten: "Patisserie" }))).toContainEqual({ spalte: "posten", op: "eq", wert: "Patisserie" });
  });
});
