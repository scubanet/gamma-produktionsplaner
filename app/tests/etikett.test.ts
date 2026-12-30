import { describe, expect, it } from "vitest";
import { einheitHinweis, einheitWechsel, etikettEingabe, etikettFormular, kontrollHinweise, verbrauchenHerleitung, vorschauDatum, vorschauFelder, vorschauZaehler, vorschlagHinweis, type EtikettVorschlag } from "../lib/etikett";

const v = (p: Partial<EtikettVorschlag>): EtikettVorschlag => ({
  allergene: "siehe Rezept", beutel: 6, beutel_rest: 6, beutel_vorhanden: 0, einheit: "kg", herleitung: "", kategorie: "Sauce",
  lagerung: "0–2 °C", liter_annahme: false, menge_pro_beutel: 2, menge_vorhanden: 0, produkt: "Portweinjus",
  produkt_code: "P0123", regeneration: "Herd", status: "gerechnet", tk: false, ...p,
});
const g = { produziert_am: "2026-12-22", haltbar_bis: "2027-01-12", haltbarkeit_tage: 21 };
const f = { anzahl: "6", menge: "2", produziert_am: "2026-12-22", verbrauchen_bis: "", koch_id: "", einheit: "kg" };
const heute = "2026-12-26";
const koeche = [{ id: "k1", name: "M. Muster" }, { id: "k2", name: "A. Beispiel" }];

describe("Etiketten: Formular und Eingabe", () => {
  it("belegt Anzahl mit dem Rest und die Menge mit der Füllmenge vor", () => {
    expect(etikettFormular(v({ beutel_rest: 4, beutel_vorhanden: 2 }), g)).toEqual({ anzahl: "4", menge: "2", produziert_am: "2026-12-22", verbrauchen_bis: "", koch_id: "", einheit: "kg" });
    expect(etikettFormular(null, g, "k2").koch_id).toBe("k2");
    expect(etikettFormular(null, g)).toMatchObject({ anzahl: "", menge: "" });
    expect(etikettFormular(v({ beutel_rest: 0 }), g).anzahl).toBe("");
  });
  it("gibt das Produktionsdatum immer mit, das Verbrauchsdatum nur von Hand", () => {
    expect(etikettEingabe(f, g, heute)).toEqual({ p_anzahl: 6, p_menge: 2, p_einheit: "kg", p_produziert_am: "2026-12-22" });
    expect(etikettEingabe({ ...f, menge: "2,5", produziert_am: "2026-12-21", verbrauchen_bis: "2027-01-05" }, g, heute))
      .toEqual({ p_anzahl: 6, p_menge: 2.5, p_einheit: "kg", p_produziert_am: "2026-12-21", p_verbrauchen_bis: "2027-01-05" });
  });
  it("lehnt ungültige Zahlen ab", () => {
    for (const anzahl of ["", "0", "2.5", "501", "abc"]) expect(etikettEingabe({ ...f, anzahl }, g, heute)).toHaveProperty("fehler");
    for (const menge of ["", "0", "-1", "1.2345", "x"]) expect(etikettEingabe({ ...f, menge }, g, heute)).toHaveProperty("fehler");
  });
  it("nimmt für eine Nachproduktion einen späteren Tag als den der Zeile, aber nie die Zukunft", () => {
    expect(etikettEingabe({ ...f, produziert_am: heute }, g, heute)).toMatchObject({ p_produziert_am: heute });
    expect(etikettEingabe({ ...f, produziert_am: "2026-12-27" }, g, heute)).toHaveProperty("fehler");
    expect(etikettEingabe({ ...f, produziert_am: "" }, g, heute)).toHaveProperty("fehler");
  });
  it("verlangt das Verbrauchsdatum, wenn die Haltbarkeit fehlt, und nie vor dem Produktionsdatum", () => {
    const ohne = { ...g, haltbar_bis: null, haltbarkeit_tage: null };
    expect(etikettEingabe(f, ohne, heute)).toHaveProperty("fehler");
    expect(etikettEingabe({ ...f, verbrauchen_bis: "2026-12-30" }, ohne, heute)).toMatchObject({ p_verbrauchen_bis: "2026-12-30" });
    expect(etikettEingabe({ ...f, verbrauchen_bis: "2026-12-20" }, g, heute)).toHaveProperty("fehler");
  });
});

describe("Etiketten: Koch", () => {
  it("verlangt einen Koch aus der Liste, sobald Köche erfasst sind", () => {
    expect(etikettEingabe(f, g, heute, koeche)).toEqual({ fehler: "Bitte den Koch wählen." });
    expect(etikettEingabe({ ...f, koch_id: "weg" }, g, heute, koeche)).toHaveProperty("fehler");
    expect(etikettEingabe({ ...f, koch_id: "k1" }, g, heute, koeche)).toEqual({ p_anzahl: 6, p_menge: 2, p_einheit: "kg", p_koch: "k1", p_produziert_am: "2026-12-22" });
  });
  it("legt ohne erfasste Köche ohne Koch an", () => {
    expect(etikettEingabe({ ...f, koch_id: "k1" }, g, heute, [])).toEqual({ p_anzahl: 6, p_menge: 2, p_einheit: "kg", p_produziert_am: "2026-12-22" });
  });
  it("zeigt den Namen auf dem Etikett, sonst einen Platzhalter", () => {
    const wert = (ff: typeof f, k = koeche) => vorschauFelder(v({}), ff, k).find((x) => x.label === "Koch")?.wert;
    expect(wert({ ...f, koch_id: "k1" })).toBe("M. Muster");
    expect(wert(f)).toBe("[Koch]");
    expect(wert(f, [])).toBe("–");
  });
});

describe("Etiketten: Vorschau", () => {
  it("zeigt das Verbrauchsdatum der Datenbank und rechnet nicht selbst", () => {
    expect(vorschauDatum(f, g)).toBe("12.01.2027");
    expect(vorschauDatum({ ...f, produziert_am: "2026-12-21" }, g)).toBe("+ 21 Tage");
    expect(vorschauDatum({ ...f, verbrauchen_bis: "2027-01-05" }, g)).toBe("05.01.2027");
    expect(vorschauDatum(f, { ...g, haltbar_bis: null, haltbarkeit_tage: null })).toBe("[Datum]");
  });
  it("nennt die Felder des Etiketts ohne Anlass und Menülinie", () => {
    const felder = vorschauFelder(v({}), f);
    expect(felder.map((x) => x.label)).toEqual(["Menge", "Produziert", "Koch", "Lagerung", "Regeneration", "Allergene"]);
    expect(felder.map((x) => x.wert)).toEqual(["2.00 kg", "22.12.2026", "–", "0–2 °C", "Herd", "siehe Rezept"]);
    expect(vorschauFelder(null, { ...f, menge: "" }).map((x) => x.wert)).toEqual(["[Menge]", "22.12.2026", "–", "[Lagerung]", "–", "siehe Rezept"]);
  });
  it("zählt die Beutel und beschreibt den Vorschlag", () => {
    expect(vorschauZaehler(f)).toBe("Beutel 1 von 6");
    expect(vorschauZaehler({ ...f, anzahl: "" })).toBe("Beutel");
    expect(vorschlagHinweis(v({ beutel_vorhanden: 2, menge_vorhanden: 4 }))).toBe("Vorschlag: 6 Beutel. Bereits 2 Beutel, 4.00 kg etikettiert.");
    expect(vorschlagHinweis(v({ status: "kein Rezept", beutel_vorhanden: 3, menge_vorhanden: 6 }))).toContain("Bereits 3 Beutel, 6.00 kg etikettiert.");
    expect(vorschlagHinweis(v({ status: "Füllmenge pro Beutel fehlt" }))).toContain("Füllmenge pro Beutel fehlt");
    expect(vorschlagHinweis(null)).toContain("Kein Vorschlag");
  });
});

describe("Etiketten: Kontrolle vor dem Druck", () => {
  const standard = { quelle: "herstellart", standard_kurz: true, herleitung: "Kein eigener Wert: Standard der Herstellart Frisch = 3 Tage", haltbarkeit_tage: 3 };
  const eigen = { quelle: "eigener_wert", standard_kurz: false, herleitung: "Eigener Wert in der Systemzuteilung: 21 Tage", haltbarkeit_tage: 21 };
  it("warnt, wenn die Haltbarkeit noch auf dem Standard von 3 Tagen steht", () => {
    const h = kontrollHinweise(f, v({}), standard);
    expect(h).toHaveLength(1);
    expect(h[0]).toContain("Standard von 3 Tagen");
  });
  it("warnt nicht bei eigenem Wert oder von Hand gesetztem Datum", () => {
    expect(kontrollHinweise(f, v({}), eigen)).toEqual([]);
    expect(kontrollHinweise({ ...f, verbrauchen_bis: "2026-12-30" }, v({}), standard)).toEqual([]);
    expect(kontrollHinweise(f, v({}), null)).toEqual([]);
  });
  it("warnt, wenn mehr Beutel gedruckt werden, als noch fehlen", () => {
    expect(kontrollHinweise({ ...f, anzahl: "6" }, v({ beutel_vorhanden: 4, beutel_rest: 2 }), eigen)[0]).toContain("4 mehr gedruckt");
    expect(kontrollHinweise({ ...f, anzahl: "3" }, v({ beutel_vorhanden: 6, beutel_rest: 0 }), eigen)[0]).toContain("fehlt keiner mehr");
    expect(kontrollHinweise({ ...f, anzahl: "2" }, v({ beutel_vorhanden: 4, beutel_rest: 2 }), eigen)).toEqual([]);
    expect(kontrollHinweise({ ...f, anzahl: "10" }, v({ beutel_vorhanden: 0, beutel_rest: 6 }), eigen)).toEqual([]);
  });
  it("warnt, wenn eine Nachproduktion das frühere Datum bekommt", () => {
    const t = { tag_zeile: "2026-12-22", tag_vorschlag: heute, nachproduktion: true, tag: heute, verbrauchen_bis: "2027-01-16", herleitung: "" };
    expect(kontrollHinweise(f, v({}), eigen, t)[0]).toContain("Produktionsdatum 22.12.2026, nicht das heutige");
    expect(kontrollHinweise({ ...f, produziert_am: heute }, v({}), eigen, t)).toEqual([]);
    expect(kontrollHinweise(f, v({}), eigen, { ...t, nachproduktion: false, tag_vorschlag: "2026-12-22" })).toEqual([]);
  });
  it("sagt, woher «Verbrauchen bis» kommt", () => {
    expect(verbrauchenHerleitung(f, standard)).toBe(standard.herleitung);
    expect(verbrauchenHerleitung({ ...f, verbrauchen_bis: "2026-12-30" }, standard)).toBe("von Hand gesetzt");
    expect(verbrauchenHerleitung(f, null)).toBe("[Haltbarkeit]");
  });
});

describe("Etiketten: Einheit wählen", () => {
  it("nimmt die Einheit des Bedarfs, sonst die der Zeile, sonst kg", () => {
    expect(etikettFormular(v({ einheit: "l" }), g, "", "kg").einheit).toBe("l");
    expect(etikettFormular(null, g, "", "Stk").einheit).toBe("Stk");
    expect(etikettFormular(null, g).einheit).toBe("kg");
  });
  it("lässt die Menge zwischen kg und l stehen, leert sie bei Stück und holt den Vorschlag zurück", () => {
    expect(einheitWechsel({ ...f, menge: "1.5" }, "l", v({}))).toEqual({ einheit: "l", menge: "1.5" });
    expect(einheitWechsel(f, "Stk", v({}))).toEqual({ einheit: "Stk", menge: "" });
    expect(einheitWechsel({ ...f, einheit: "Stk", menge: "12" }, "kg", v({}))).toEqual({ einheit: "kg", menge: "2" });
    expect(einheitWechsel({ ...f, einheit: "Stk", menge: "12" }, "l", v({}))).toEqual({ einheit: "l", menge: "" });
  });
  it("gibt die gewählte Einheit mit; Stück nur ganz", () => {
    expect(etikettEingabe({ ...f, menge: "12", einheit: "Stk" }, g, heute)).toMatchObject({ p_menge: 12, p_einheit: "Stk" });
    expect(etikettEingabe({ ...f, menge: "1.5", einheit: "Stk" }, g, heute)).toHaveProperty("fehler");
    expect(etikettEingabe({ ...f, einheit: "g" }, g, heute)).toHaveProperty("fehler");
    expect(vorschauFelder(v({}), { ...f, menge: "12", einheit: "Stk" })[0].wert).toBe("12 Stk");
  });
  it("sagt, wenn die Einheit nicht zum Bedarf passt", () => {
    expect(einheitHinweis("kg", "kg")).toBeNull();
    expect(einheitHinweis("Stk", null)).toBeNull();
    expect(einheitHinweis("Stk", "kg")).toContain("Gewicht pro Stück");
    expect(einheitHinweis("l", "kg")).toContain("1 l = 1 kg");
    expect(kontrollHinweise({ ...f, einheit: "Stk" }, v({}), null)).toHaveLength(1);
    expect(kontrollHinweise({ ...f, einheit: "Stk" }, null, null, null, "kg")).toHaveLength(1);
  });
});
