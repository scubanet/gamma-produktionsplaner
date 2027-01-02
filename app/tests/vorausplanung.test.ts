import { describe, expect, it } from "vitest";
import {
  anlassOptionen, auswahlVon, bedarfTitel, einplanenMenge, einplanenTag, ersterEinplanbarer, fensterText, geplantKlasse, geplantNach, gerichteGesucht, gerichteKurz, gerichteNach, gerichteVon,
  knappText, nachProdukt, produkteFuer, sortierungLesen, tagText, vorausSortieren, vorausSuchen, zaehlen,
  type VorausBedarf, type VorausProdukt,
} from "../lib/vorausplanung";

const produkt = (p: Partial<VorausProdukt>): VorausProdukt => ({
  produkt_id: "p1", produkt_nr: 1, produkt: "Sauce", kategorie: "Sauce", einheit: "kg", gruppe: "kg|l", haltbarkeit_tage: 21,
  menge_im_lager: 0, menge_bedarf: 0, menge_aus_lager: 0, menge_fehlt: 0, menge_jetzt: 0, jetzt_bis: null, jetzt_spaetestens: null,
  menge_spaeter: 0, spaeter_ab: null, spaeter_spaetestens: null, naechster_bedarf: null, letzter_bedarf: null, bedarfe: 1, anlaesse: null,
  ohne_menge: false, ohne_werktag: false, eingeplant_am: null, zustand: "gedeckt", herleitung: null, ...p,
});

const bedarf = (b: Partial<VorausBedarf>): VorausBedarf => ({
  produkt_id: "p1", anlass_id: "a1", anlass: "HCD", produktion: "anlass", service_id: null, service: null, datum: "2026-12-20", einheit: "kg",
  gruppe: "kg|l", menge_bedarf: 1, menge_gepackt: 0, menge_aus_lager: 0, menge_fehlt: 1, frisch: false, abgehakt: false, haltbarkeit_tage: 21,
  fruehestens: "2026-11-30", spaetestens: "2026-12-18", zustand: "jetzt", ohne_werktag: false, herleitung: null, ...b,
});

describe("Vorausplanung", () => {
  it("ordnet Produkte den Auswahlen zu; ohne Haltbarkeit zählt als später", () => {
    expect(auswahlVon(produkt({ zustand: "jetzt" }))).toBe("jetzt");
    expect(auswahlVon(produkt({ zustand: "ohne_haltbarkeit" }))).toBe("spaeter");
    expect(auswahlVon(produkt({ zustand: "ohne_menge" }))).toBe("gedeckt");
    expect(zaehlen([produkt({ zustand: "jetzt" }), produkt({ zustand: "abgehakt" }), produkt({ zustand: "spaeter" })])).toEqual({ jetzt: 1, spaeter: 1, gedeckt: 0, alle: 3 });
  });

  it("sortiert «jetzt» nach dem Tag, an dem es gebraucht wird, und filtert nach Anlass", () => {
    const a = produkt({ produkt_id: "a", produkt: "B-Sauce", zustand: "jetzt", jetzt_spaetestens: "2026-12-25" });
    const b = produkt({ produkt_id: "b", produkt: "A-Sauce", zustand: "jetzt", jetzt_spaetestens: "2026-12-18" });
    const c = produkt({ produkt_id: "c", zustand: "spaeter", spaeter_ab: "2027-01-04" });
    const m = nachProdukt([bedarf({ produkt_id: "a", anlass_id: "x" }), bedarf({ produkt_id: "b", anlass_id: "y" })]);
    expect(produkteFuer([a, b, c], "jetzt", "", m).map((p) => p.produkt_id)).toEqual(["b", "a"]);
    expect(produkteFuer([a, b, c], "jetzt", "x", m).map((p) => p.produkt_id)).toEqual(["a"]);
    expect(produkteFuer([a, b, c], "alle", "", m)).toHaveLength(3);
  });

  it("beschriftet Tage mit Wochentag und das Zeitfenster", () => {
    expect(tagText("2026-12-25")).toBe("Fr 25.12.2026");
    expect(tagText(null)).toBe("–");
    expect(fensterText({ fruehestens: "2026-12-01", spaetestens: "2026-12-25" }, "2026-12-19")).toBe("ab sofort bis Fr 25.12.2026");
    expect(fensterText({ fruehestens: "2027-01-04", spaetestens: "2027-01-08" }, "2026-12-19")).toBe("ab Mo 04.01.2027 bis Fr 08.01.2027");
    expect(fensterText({ fruehestens: null, spaetestens: "2027-01-08" }, "2026-12-19")).toBe("[Haltbarkeit] bis Fr 08.01.2027");
  });

  it("vorbei ist kein «überfällig», nur ein Hinweis", () => {
    expect(knappText("2026-12-18", "2026-12-19")).toBe("so bald wie möglich (Vorlauf eigentlich bis Fr 18.12.2026)");
    expect(fensterText({ fruehestens: "2026-12-14", spaetestens: "2026-12-18" }, "2026-12-19")).toBe("so bald wie möglich (Vorlauf eigentlich bis Fr 18.12.2026)");
    expect(knappText("2026-12-19", "2026-12-19")).toBeNull();
    expect(knappText("2026-12-25", "2026-12-19")).toBeNull();
  });

  it("nennt beim Wellen-Anlass den Service, beim Kleinanlass nur den Anlass", () => {
    expect(bedarfTitel({ anlass: "Spengler Cup", service: "Spiel 1", produktion: "wellen" })).toBe("Spengler Cup · Spiel 1");
    expect(bedarfTitel({ anlass: "HCD", service: null, produktion: "anlass" })).toBe("HCD");
  });

  it("listet Anlässe einmal, nach erstem Datum", () => {
    const o = anlassOptionen([
      bedarf({ anlass_id: "w", anlass: "WEF", datum: "2027-01-12" }),
      bedarf({ anlass_id: "s", anlass: "Spengler Cup", datum: "2026-12-27" }),
      bedarf({ anlass_id: "s", anlass: "Spengler Cup", datum: "2026-12-26" }),
    ]);
    expect(o).toEqual([{ value: "s", label: "Spengler Cup (ab 26.12.2026)" }, { value: "w", label: "WEF (ab 12.01.2027)" }]);
  });
});

describe("Einplanen aus der Vorausplanung", () => {
  it("schlägt den nächsten Werktag vor, aber nicht vor frühestens", () => {
    // Sa 19.12.2026 → Mo 21.12.
    expect(einplanenTag({ fruehestens: "2026-12-10", spaetestens: "2026-12-24", datum: "2026-12-28" }, "2026-12-19")).toBe("2026-12-21");
    // Anlass So 20.12., heute Sa: heute produzieren, nicht erst am Montag
    expect(einplanenTag({ fruehestens: "2026-12-13", spaetestens: "2026-12-18", datum: "2026-12-20" }, "2026-12-19")).toBe("2026-12-19");
    expect(einplanenTag({ fruehestens: null, spaetestens: null, datum: null }, "2026-12-17")).toBe("2026-12-18");
    // frühestens Mi 30.12. liegt später
    expect(einplanenTag({ fruehestens: "2026-12-30", spaetestens: "2027-01-04", datum: "2027-01-05" }, "2026-12-19")).toBe("2026-12-30");
    // frühestens auf einem Samstag → Montag
    expect(einplanenTag({ fruehestens: "2027-01-02", spaetestens: "2027-01-07", datum: "2027-01-08" }, "2026-12-19")).toBe("2027-01-04");
  });
  it("schlägt nie einen Tag nach dem spätesten Produktionstag vor", () => {
    // Mo 21.12., Anlass Mi 23.12. mit 2 Tagen Vorlauf: spätestens Mo 21.12. → heute, nicht Di 22.12.
    expect(einplanenTag({ fruehestens: "2026-12-10", spaetestens: "2026-12-21", datum: "2026-12-23" }, "2026-12-21")).toBe("2026-12-21");
    // spätestens schon vorbei (Fr 18.12.), heute Mo 21.12.: heute, so bald wie möglich
    expect(einplanenTag({ fruehestens: "2026-12-10", spaetestens: "2026-12-18", datum: "2026-12-23" }, "2026-12-21")).toBe("2026-12-21");
    // spätestens = nächster Werktag: der bleibt
    expect(einplanenTag({ fruehestens: "2026-12-10", spaetestens: "2026-12-22", datum: "2026-12-24" }, "2026-12-21")).toBe("2026-12-22");
    // frühestens nach spätestens (Haltbarkeit kürzer als Vorlauf): frühestens geht vor, damit es bis zum Anlass hält
    expect(einplanenTag({ fruehestens: "2026-12-23", spaetestens: "2026-12-22", datum: "2026-12-25" }, "2026-12-21")).toBe("2026-12-23");
  });
  it("nimmt den ersten Bedarf, der noch fehlt", () => {
    const b = [
      { zustand: "gedeckt", menge_fehlt: 0, datum: "2026-12-20" },
      { zustand: "spaeter", menge_fehlt: 3, datum: "2027-01-10" },
      { zustand: "jetzt", menge_fehlt: 1.5, datum: "2026-12-27" },
    ];
    expect(ersterEinplanbarer(b)?.datum).toBe("2026-12-27");
    // Der erste ist schon eingeplant: der Knopf zeigt auf den nächsten; ist alles eingeplant, wieder auf den ersten
    expect(ersterEinplanbarer(b, (x) => x.datum === "2026-12-27")?.datum).toBe("2027-01-10");
    expect(ersterEinplanbarer(b, () => true)?.datum).toBe("2026-12-27");
    expect(einplanenMenge({ menge_fehlt: 1.2345 })).toBe("1.235");
    expect(einplanenMenge({ menge_fehlt: 0 })).toBe("");
  });
});

describe("Gerichte", () => {
  it("führt Gerichte der Bedarfe ohne Doppelte zusammen", () => {
    const nach = gerichteNach([
      { produkt_id: "p", anlass_id: "a", service_id: null, gerichte: ["Rigatoni", "Salat"] },
      { produkt_id: "p", anlass_id: "w", service_id: "s1", gerichte: ["Salat", "Suppe"] },
    ]);
    const g = gerichteVon([{ produkt_id: "p", anlass_id: "a", service_id: null }, { produkt_id: "p", anlass_id: "w", service_id: "s1" }], nach);
    expect(g).toEqual(["Rigatoni", "Salat", "Suppe"]);
    expect(gerichteKurz(g, 2)).toBe("Rigatoni · Salat · + 1 weitere");
    expect(gerichteKurz([])).toBeNull();
  });
});

describe("Schon eingeplant", () => {
  it("ordnet Produkt und Bedarf zu, getrennt nach Einheitengruppe", () => {
    const z = {
      produkt_id: "p1", gruppe: "kg|l", anlass_id: "a", service_id: null, einheit: "kg", stand: "eingeplant", menge_geplant: 4, menge_offen: 0,
      geplant_am: "2026-12-30", produkt_stand: "teilweise", produkt_menge_geplant: 4, produkt_menge_offen: 6, herleitung: null,
    };
    const g = geplantNach([z]);
    expect(g.produkt({ produkt_id: "p1", gruppe: "kg|l" })?.produkt_stand).toBe("teilweise");
    expect(g.produkt({ produkt_id: "p1", gruppe: "Stk" })).toBeNull();
    expect(g.bedarf(bedarf({ produkt_id: "p1", gruppe: "kg|l", anlass_id: "a", service_id: null }))?.stand).toBe("eingeplant");
    expect(g.bedarf(bedarf({ produkt_id: "p1", gruppe: "kg|l", anlass_id: "b", service_id: null }))).toBeNull();
  });
  it("färbt nur Eingeplantes", () => {
    expect(geplantKlasse("eingeplant")).toContain("pl-geplant--ganz");
    expect(geplantKlasse("teilweise")).toContain("pl-geplant--teil");
    expect(geplantKlasse(null)).toBe("");
  });
});

describe("Suchen und Sortieren", () => {
  const gulasch = produkt({ produkt_id: "a", produkt_nr: 12, produkt: "Gulaschsuppe", kategorie: "Suppe", menge_bedarf: 40 });
  const pueree = produkt({ produkt_id: "b", produkt_nr: 627, produkt: "Fenchelpüree", kategorie: "Beilage", einheit: "l", menge_bedarf: 120 });
  const wrap = produkt({ produkt_id: "c", produkt_nr: 3, produkt: "Wrap", kategorie: "Apéro", einheit: "Stk", gruppe: "Stk", menge_bedarf: 900 });
  const ohne = produkt({ produkt_id: "d", produkt_nr: null, produkt: "Aioli", menge_bedarf: null });
  const alle = [gulasch, wrap, pueree, ohne];
  const gerichte = (p: VorausProdukt) => (p.produkt_id === "a" ? ["Suppe mit Fenchel"] : []);
  const ids = (l: VorausProdukt[]) => l.map((p) => p.produkt_id).join("");

  it("findet nach Name, Nummer, Kategorie und Gericht, Treffer im Namen zuerst", () => {
    expect(ids(vorausSuchen(alle, "FENCHEL", gerichte))).toBe("ba");
    expect(ids(vorausSuchen(alle, "puree", gerichte))).toBe("b");
    expect(ids(vorausSuchen(alle, "P0627", gerichte))).toBe("b");
    expect(ids(vorausSuchen(alle, "apero", gerichte))).toBe("c");
    expect(vorausSuchen(alle, "xyz", gerichte)).toEqual([]);
    expect(vorausSuchen(alle, "  ", gerichte)).toBe(alle);
  });

  it("stellt das gesuchte Gericht an den Anfang", () => {
    expect(gerichteGesucht(["Salat", "Rigatoni", "Fenchel"], "fenchel")).toEqual(["Fenchel", "Salat", "Rigatoni"]);
    expect(gerichteGesucht(["Salat", "Rigatoni"], "")).toEqual(["Salat", "Rigatoni"]);
  });

  it("sortiert nach Gesamtmenge (kg und Liter vor Stück, ohne Menge zuletzt) und nach Name", () => {
    expect(ids(vorausSortieren(alle, "menge"))).toBe("bacd");
    expect(ids(vorausSortieren(alle, "name"))).toBe("dbac");
    expect(ids(vorausSortieren(alle, "dringend"))).toBe("acbd");
    expect(sortierungLesen("quatsch")).toBe("dringend");
    expect(sortierungLesen("menge")).toBe("menge");
  });
});
