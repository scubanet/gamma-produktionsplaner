import { describe, expect, it } from "vitest";
import { bezugText, istProduktion, pill, sortieren, zaehlen, zaehlText, ziel, type KontrollHinweis } from "../lib/kontrolle";

const hinweis = (h: Partial<KontrollHinweis>): KontrollHinweis => ({
  farbe: "gelb", code: "kontrolle_fenster_knapp", text: "Text", anlass_id: "a1", anlass: "HCD", datum: "2026-12-20", spaetestens: "2026-12-18",
  anzahl: 1, bezuege: [], herleitung: null, rang: 104, ...h,
});

describe("Kontrolle", () => {
  it("sortiert rot vor gelb, dann nach Datum", () => {
    const l = sortieren([
      hinweis({ anlass: "B", rang: 104, datum: "2026-12-22" }),
      hinweis({ anlass: "A", rang: 104, datum: "2026-12-21" }),
      hinweis({ anlass: "R", farbe: "rot", rang: 2, datum: "2026-12-30" }),
    ]);
    expect(l.map((h) => h.anlass)).toEqual(["R", "A", "B"]);
  });

  it("zählt und beschriftet", () => {
    expect(zaehlText(zaehlen([hinweis({ farbe: "rot" }), hinweis({}), hinweis({})]))).toBe("1 roter und 2 gelbe Hinweise");
    expect(zaehlText({ rot: 0, gelb: 1 })).toBe("1 gelber Hinweis");
    expect(zaehlText({ rot: 0, gelb: 0 })).toBe("Keine Hinweise");
  });

  it("verlinkt dorthin, wo der Hinweis behoben wird", () => {
    expect(ziel(hinweis({ code: "kontrolle_spaetestens_heute" }))?.href).toBe("/produktion/vorausplanung/?anlass=a1");
    expect(ziel(hinweis({ code: "kontrolle_ohne_beutel" }))?.href).toBe("/produktion/vorausplanung/?anlass=a1");
    expect(ziel(hinweis({ code: "kontrolle_ohne_produkt" }))?.href).toBe("/systemzuteilung/?anlass=a1");
    expect(ziel(hinweis({ code: "kontrolle_abschluss_offen" }))?.href).toBe("/packliste/?anlass=a1");
    expect(istProduktion({ code: "kontrolle_abschluss_offen" })).toBe(false);
    expect(ziel(hinweis({ code: "service_ohne_gaeste" }))?.href).toBe("/anlaesse/bearbeiten/?id=a1");
    expect(ziel(hinweis({ anlass_id: null }))).toBeNull();
    expect(istProduktion({ code: "komponente_ohne_menge" })).toBe(false);
  });

  it("kürzt die Bezüge und zeigt Farben wie die Prüfhinweise", () => {
    expect(bezugText(["a", "b", "c", "d", "e"])).toBe("a; b; c und 2 weitere");
    expect(bezugText(null)).toBe("");
    expect(pill("rot")).toBe("critical");
    expect(pill("gelb")).toBe("warn");
  });
});
