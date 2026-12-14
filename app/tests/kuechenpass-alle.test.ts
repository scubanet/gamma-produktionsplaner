import { describe, expect, it } from "vitest";
import { alleErledigt, alleHerkunft, alleNachKategorie, alleSuchen, alleZeilen, wahlAdresse, wahlAnlass, wahlAusAdresse, wahlOptionen } from "../lib/kuechenpass-alle";
import { passAnlaesse, type AnlassZeile } from "../lib/kleinanlass";
import type { PassZeile } from "../lib/kueche";
import type { LagerZeile } from "../lib/lagerproduktion";
import type { Aufgabe } from "../lib/checkliste";

const a = (p: Partial<AnlassZeile>): AnlassZeile =>
  ({
    anlass_id: "bar", anlass_nummer: null, anlass_status: "bestaetigt", anlass: "Spengler Cup Bar-Karte", anlass_datum: "2026-12-26", services_ohne_datum: 0, produktion_am: "2026-12-25",
    kategorie: "Kalte Vegi Vorspeise", komponente_id: "kq", komponente: "Käse-Quiche", menge: 4.2, einheit_total: "kg", zeilen_ohne_menge: 0, art: "ok",
    haltbarkeit_tage: 5, rezept_id: null, zustaendig: null, erledigt_am: null, erledigt_von: null, produziert_am: null, haltbar_bis: "2026-12-30",
    haltbar_grundlage: "geplant", ...p,
  }) as AnlassZeile;

const s = (p: Partial<PassZeile>): PassZeile => ({ komponenteId: "ko", komponente: "Quiche aux Oignons", kategorie: "Apéro", menge: 96, einheit: "Port.", nr: 2, haltbarBis: null, datum: "2026-12-15", ...p });

const l = (p: Partial<LagerZeile>): LagerZeile =>
  ({ id: "l1", komponente_id: "kb", komponente: "Brandteig-Rohlinge", kategorie: "Apéro", menge: 1.2, einheit: "kg", tag: "2026-12-15", erledigt_am: null, produziert_am: null, ...p }) as LagerZeile;

const heute = "2026-12-14";

describe("Küchenpass Alle", () => {
  const anlaesse = passAnlaesse([a({}), a({ komponente_id: "kl", komponente: "Lauch-Speck Quiche", kategorie: "Kalte Fleischvorspeise", erledigt_am: "2026-12-14T07:23:20Z" }), a({ anlass_id: "sa", anlass: "SportsAward", anlass_datum: "2027-01-03", komponente_id: "ko", komponente: "Quiche aux Oignons", kategorie: "Apéro" })], heute);
  const aufgaben = new Map<string, Aufgabe>([["ko|2", { komponente_id: "ko", welle_nr: 2, zustaendig: null, erledigt_am: null }]]);
  const zeilen = alleZeilen([s({})], aufgaben, anlaesse, [l({}), l({ id: "alt", komponente: "Gemüsefond", erledigt_am: "2026-11-25T10:00:00Z", produziert_am: "2026-11-25" })]);

  it("führt Saison, Kleinanlässe und Lager zusammen, nach Kategorie, Name und Herkunft", () => {
    expect(zeilen.map((z) => `${z.kategorie}|${z.komponente}|${z.quelle}`)).toEqual([
      "Apéro|Brandteig-Rohlinge|lager",
      "Apéro|Gemüsefond|lager",
      "Apéro|Quiche aux Oignons|saison",
      "Apéro|Quiche aux Oignons|anlass",
      "Kalte Fleischvorspeise|Lauch-Speck Quiche|anlass",
      "Kalte Vegi Vorspeise|Käse-Quiche|anlass",
    ]);
    expect(alleNachKategorie(zeilen).map((g) => g.kategorie)).toEqual(["Apéro", "Kalte Fleischvorspeise", "Kalte Vegi Vorspeise"]);
  });

  it("sucht über alles, auch nach dem Namen des Anlasses, offen und erledigt", () => {
    expect(alleSuchen(zeilen, new Map(), "offen", "quiche", heute).map((z) => z.komponente)).toEqual(["Quiche aux Oignons", "Quiche aux Oignons", "Lauch-Speck Quiche", "Käse-Quiche"]);
    expect(alleSuchen(zeilen, new Map(), "offen", "bar-karte", heute).map((z) => z.komponente)).toEqual(["Lauch-Speck Quiche", "Käse-Quiche"]);
    // Alte abgehakte Lagerproduktion nur über die Suche.
    expect(alleSuchen(zeilen, new Map(), "erledigt", "", heute).map((z) => z.komponente)).toEqual(["Lauch-Speck Quiche"]);
    expect(alleSuchen(zeilen, new Map(), "offen", "gemüsefond", heute)).toHaveLength(1);
  });

  it("Häkchen auf dem Gerät gilt vor der Datenbank", () => {
    const kaese = zeilen.find((z) => z.komponente === "Käse-Quiche")!;
    expect(alleErledigt(kaese, new Map())).toBe(false);
    expect(alleErledigt(kaese, new Map([[kaese.key, "2026-12-14T08:00:00Z"]]))).toBe(true);
    expect(alleSuchen(zeilen, new Map([[kaese.key, "x"]]), "offen", "", heute).map((z) => z.komponente)).not.toContain("Käse-Quiche");
  });

  it("zeigt, woher eine Zeile kommt", () => {
    expect(alleHerkunft(zeilen[2], "Spengler Cup")).toEqual({ name: "Spengler Cup", text: "Saison · Welle 2 · ab 15.12.2026" });
    expect(alleHerkunft(zeilen[3], "Spengler Cup")).toEqual({ name: "SportsAward", text: "Kleinanlass · 03.01.2027" });
    expect(alleHerkunft(zeilen[0], "Spengler Cup").name).toBe("Lager");
  });

  it("Filter oben: Alle, Saison, jeder Kleinanlass und Lager, mit offenen Zeilen", () => {
    expect(wahlOptionen("Spengler Cup", anlaesse, zeilen, new Map()).map((o) => o.label)).toEqual([
      "Alle · 4 offen",
      "Spengler Cup (Wellen) · 1",
      "Spengler Cup Bar-Karte · 1",
      "SportsAward · 1",
      "Lager · 1",
    ]);
  });

  it("liest und schreibt die Wahl in der Adresse", () => {
    expect(wahlAusAdresse("")).toBe("alle");
    expect(wahlAusAdresse("?welle=2")).toBe("saison");
    expect(wahlAusAdresse("?ansicht=lager")).toBe("lager");
    expect(wahlAusAdresse("?ansicht=anlaesse")).toBe("alle");
    expect(wahlAusAdresse("?ansicht=anlaesse&anlass=bar")).toBe("anlass:bar");
    expect(wahlAnlass("anlass:bar")).toBe("bar");
    expect(wahlAdresse("anlass:bar")).toBe("/kueche/?ansicht=anlaesse&anlass=bar");
    expect(wahlAdresse("alle")).toBe("/kueche/");
  });
});
