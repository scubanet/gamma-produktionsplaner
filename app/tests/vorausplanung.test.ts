import { describe, expect, it } from "vitest";
import {
  anlassOptionen, auswahlVon, bedarfTitel, fensterText, knappText, nachProdukt, produkteFuer, tagText, zaehlen,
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
