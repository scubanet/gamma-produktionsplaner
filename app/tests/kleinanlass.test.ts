import { describe, expect, it } from "vitest";
import {
  anlassErledigt, anlassFiltern, anlassHaltbar, anlassNachKategorie, anlassSchluessel, anlassStand, anlassSuchen, anlassTreffer, ansichtLesen, artText, heuteZuerich,
  passAnlaesse, plusTage, zuteilungFehlt, zuteilungHref, zuteilungZurueck, type AnlassZeile,
} from "../lib/kleinanlass";

const z = (p: Partial<AnlassZeile>): AnlassZeile =>
  ({
    anlass_id: "a1", anlass_nummer: null, anlass_status: "bestaetigt", anlass: "Leidessen Roffi", anlass_datum: "2026-12-05", services_ohne_datum: 0, produktion_am: "2026-12-04",
    kategorie: "Vorspeise", komponente_id: "k1", komponente: "Rindscarpaccio", menge: 0.99, einheit_total: "kg", zeilen_ohne_menge: 0, art: "ok",
    haltbarkeit_tage: 3, rezept_id: null, zustaendig: null, erledigt_am: null, erledigt_von: null, produziert_am: null, haltbar_bis: "2026-12-07",
    haltbar_grundlage: "geplant", ...p,
  }) as AnlassZeile;

describe("Küchenpass Kleinanlässe", () => {
  const zeilen = [
    z({ komponente_id: "k2", komponente: "Suppe", kategorie: "Suppe" }),
    z({ komponente_id: "k1" }),
    z({ anlass_id: "a2", anlass: "Apéro Gemeinde", anlass_datum: "2026-12-12", produktion_am: "2026-12-11" }),
    z({ anlass_id: "a0", anlass: "Vorbei", anlass_datum: "2026-11-28", produktion_am: "2026-11-27" }),
  ];

  it("gruppiert pro Anlass nach Produktionstag, Zeilen nach Kategorie und Name", () => {
    const a = passAnlaesse(zeilen, "2026-12-01");
    expect(a.map((x) => [x.name, x.produktionAm, x.zeilen.map((r) => r.komponente)])).toEqual([
      ["Leidessen Roffi", "2026-12-04", ["Suppe", "Rindscarpaccio"]],
      ["Apéro Gemeinde", "2026-12-11", ["Rindscarpaccio"]],
    ]);
  });

  it("lässt vergangene Anlässe 2 Tage nach dem Anlass wegfallen", () => {
    expect(passAnlaesse(zeilen, "2026-11-30").map((x) => x.name)).toContain("Vorbei");
    expect(passAnlaesse(zeilen, "2026-12-01").map((x) => x.name)).not.toContain("Vorbei");
    expect(passAnlaesse([z({ anlass_datum: null, produktion_am: null })], "2027-06-01")).toHaveLength(1);
  });

  it("blendet durchgeführte und abgerechnete Anlässe sofort aus", () => {
    const r = passAnlaesse(
      [z({ anlass_status: "durchgefuehrt" }), z({ anlass_id: "a3", anlass: "Abgerechnet", anlass_status: "abgerechnet" }), z({ anlass_id: "a2", anlass: "Apéro Gemeinde", anlass_status: "bestaetigt" })],
      "2026-12-01",
    );
    expect(r.map((x) => x.name)).toEqual(["Apéro Gemeinde"]);
  });

  it("stellt vergangene Anlässe hinter die kommenden, damit der Pass mit dem nächsten öffnet", () => {
    const r = passAnlaesse([z({}), z({ anlass_id: "a2", anlass: "Apéro Gemeinde", anlass_datum: "2026-12-11", produktion_am: "2026-12-10" })], "2026-12-06");
    expect(r.map((x) => x.name)).toEqual(["Apéro Gemeinde", "Leidessen Roffi"]);
    expect(passAnlaesse([z({})], "2026-12-05").map((x) => x.name)).toEqual(["Leidessen Roffi"]);
  });

  it("zählt Häkchen aus der Datenbank und vom Gerät", () => {
    const [a] = passAnlaesse([z({ erledigt_am: "2026-12-04T07:00:00Z" }), z({ komponente_id: "k2" })], "2026-12-01");
    expect(anlassStand(a, new Map())).toEqual({ erledigt: 1, total: 2 });
    const geraet = new Map([[anlassSchluessel("a1", "k2"), "2026-12-04T08:00:00Z"], [anlassSchluessel("a1", "k1"), null]]);
    expect(anlassStand(a, geraet)).toEqual({ erledigt: 1, total: 2 });
    expect(anlassErledigt(a.zeilen.find((r) => r.komponente_id === "k2")!, geraet)).toBe(true);
    expect(anlassFiltern(a.zeilen, new Map(), "offen").map((r) => r.komponente_id)).toEqual(["k2"]);
  });

  it("gruppiert nach Kategorie", () => {
    expect(anlassNachKategorie([z({}), z({ kategorie: "Suppe" }), z({})]).map((g) => [g.kategorie, g.zeilen.length])).toEqual([["Vorspeise", 2], ["Suppe", 1]]);
  });

  it("kennzeichnet Zukauf, Lagerware, vor Ort und offene Zuteilung", () => {
    expect([artText("zukauf"), artText("lager"), artText("vor_ort"), artText("offen"), artText("ok")]).toEqual(["Zukauf", "aus dem Lager", "à la minute vor Ort", "Systemzuteilung offen", null]);
  });

  it("zeigt die Haltbarkeit mit Platzhaltern", () => {
    expect(anlassHaltbar(z({}))).toBe("haltbar bis 07.12.2026");
    expect(anlassHaltbar(z({ haltbarkeit_tage: null, haltbar_bis: null }))).toBe("haltbar bis [Haltbarkeit]");
    expect(anlassHaltbar(z({ haltbar_grundlage: "produziert", produziert_am: "2026-12-03", haltbar_bis: "2026-12-06" }))).toBe("produziert 03.12.2026 · haltbar bis 06.12.2026");
  });

  it("rechnet Kalendertage und liest die Ansicht", () => {
    expect(plusTage("2026-12-01", -2)).toBe("2026-11-29");
    expect(plusTage("2026-12-31", 1)).toBe("2027-01-01");
    expect(heuteZuerich(new Date("2026-12-03T23:30:00Z"))).toBe("2026-12-04");
    expect([ansichtLesen("anlaesse"), ansichtLesen("x"), ansichtLesen(null)]).toEqual(["anlaesse", "saison", "saison"]);
  });
});

describe("Sprung in die Systemzuteilung", () => {
  it("braucht die Zuteilung bei Status offen oder ok ohne Haltbarkeit", () => {
    expect(zuteilungFehlt({ art: "offen", haltbarkeit_tage: null })).toBe(true);
    expect(zuteilungFehlt({ art: "ok", haltbarkeit_tage: null })).toBe(true);
    expect(zuteilungFehlt({ art: "ok", haltbarkeit_tage: 3 })).toBe(false);
    expect(zuteilungFehlt({ art: "zukauf", haltbarkeit_tage: null })).toBe(false);
    expect(zuteilungFehlt({ art: "vor_ort", haltbarkeit_tage: null })).toBe(false);
    expect(zuteilungFehlt({ art: "lager", haltbarkeit_tage: null })).toBe(false);
  });

  it("öffnet die Komponente mit Anlass und Rückweg", () => {
    expect(zuteilungHref("k 1", "a1", "kueche")).toBe("/systemzuteilung/?k=k%201&anlass=a1&von=kueche");
  });

  it("führt nur zu bekannten Seiten zurück", () => {
    expect(zuteilungZurueck("?k=x&anlass=a1&von=kueche")).toEqual({ href: "/kueche/?ansicht=anlaesse&anlass=a1", label: "Zurück zum Küchenpass" });
    expect(zuteilungZurueck("?anlass=a1&von=produktion")).toEqual({ href: "/produktion/?ansicht=anlaesse&anlass=a1", label: "Zurück zur Produktionsliste" });
    expect(zuteilungZurueck("?von=https://boese.example")).toBeNull();
    expect(zuteilungZurueck("")).toBeNull();
  });
});

describe("Kleinanlässe: Suche", () => {
  const zeilen = [z({ komponente_id: "k1", komponente: "Süsskartoffelpüree", kategorie: "Beilage" }), z({ komponente_id: "k2", komponente: "Jus" })];
  const haken = new Map<string, string | null>([[anlassSchluessel("a1", "k1"), "2026-12-04T08:00:00Z"]]);
  it("findet Erledigtes trotz Filter «Noch offen», ohne Umlaute getippt", () => {
    expect(anlassSuchen(zeilen, haken, "offen", "susskart").map((x) => x.komponente)).toEqual(["Süsskartoffelpüree"]);
  });
  it("ohne Suchwort gilt der Filter", () => {
    expect(anlassSuchen(zeilen, haken, "offen", "").map((x) => x.komponente)).toEqual(["Jus"]);
  });
  it("nennt andere Anlässe mit Treffern", () => {
    const anlaesse = passAnlaesse([...zeilen, z({ anlass_id: "a2", anlass: "Weihnachtsessen", komponente_id: "k9", komponente: "Kartoffelgratin" })], "2026-12-04");
    expect(anlassTreffer(anlaesse, "kartoffel", "a1")).toEqual([{ anlassId: "a2", name: "Weihnachtsessen", treffer: 1 }]);
  });
});

describe("Lager im Anlass anrechnen", () => {
  it("bietet die Herkunft nur für Zeilen an, die auf Lager geprüft werden", async () => {
    const { quelleWahl, quelleWert } = await import("../lib/kleinanlass");
    expect(quelleWahl({ lager_herleitung: null, lager_wahl: null })).toBeNull();
    expect(quelleWahl({ lager_herleitung: "Bedarf 1 kg", lager_wahl: null })).toBe("auto");
    expect(quelleWahl({ lager_herleitung: "Bedarf 1 kg", lager_wahl: "frisch" })).toBe("frisch");
    expect([quelleWert("auto"), quelleWert("lager"), quelleWert("frisch")]).toEqual([null, "lager", "frisch"]);
  });

  it("beschreibt «teilweise aus dem Lager» mit Menge und Bedarf", async () => {
    const { lagerText } = await import("../lib/kleinanlass");
    const m = (w: number | null, e: string) => `${w} ${e}`;
    expect(lagerText({ lager_ergebnis: "teilweise", menge_aus_lager: 6.888, menge_bedarf: 9.18, einheit_total: "kg" }, m)).toBe(
      "6.888 kg von 9.18 kg aus dem Lager, Rest produzieren",
    );
    expect(lagerText({ lager_ergebnis: "lager", menge_aus_lager: 1, menge_bedarf: 1, einheit_total: "kg" }, m)).toBeNull();
    expect(lagerText({ lager_ergebnis: "frisch", menge_aus_lager: 0, menge_bedarf: 1, einheit_total: "kg" }, m)).toBe("von Hand: frisch produzieren");
  });
});
