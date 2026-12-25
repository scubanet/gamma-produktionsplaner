import { describe, expect, it } from "vitest";
import { komponenteSuchen } from "../lib/anlass";
import { gangVorschlag, importGerichte, importZeilen, lesen, type BpEntwurf, type Zeile } from "../lib/bp-import";
import { SICHER, bestandteile, bestandteileAus, gleicherName, komponentenTreffer, passung } from "../lib/komponenten-abgleich";

const liste = [
  "Grissini", "Sbrinz", "Kalbstatar", "Tartelette knusprig", "Kalbs-Involtini", "Rauchpaprika-Frischkäse", "Tomatenfocaccia", "Focaccia", "Meerrettich",
  "Preiselbeere", "Preiselbeergel", "Orange", "Rüeblitorte", "Waldpilzragout", "Waldpilzragout vegan", "Risotto", "Zwetschgengel",
  "Quiche mit Brokkoli und Pinienkernen (Apéro)", "Brokkoli", "Karamellisierte Sonnenblumenkerne", "Rotkabissalat",
].map((name, i) => ({ id: `k${i}`, name, kategorie: "Test" }));
const namen = (bezeichnung: string) => bestandteile(bezeichnung, liste).map((b) => liste.find((k) => k.id === b.komponenteId)?.name ?? null);

describe("Bestandteile", () => {
  it("trennt an Komma, Strich und Bindewörtern, ohne Klammern und Füllwörter", () => {
    expect(bestandteileAus("Kalbs-Involtini mit Rauchpaprika-Frischkäse auf Tomatenfocaccia (kalt)")).toEqual(["Kalbs-Involtini", "Rauchpaprika-Frischkäse", "Tomatenfocaccia"]);
    expect(bestandteileAus("Früchtekorb und verschiedene Riegel")).toEqual(["Früchtekorb", "Riegel"]);
  });
  it("findet Bestehendes trotz Schreibfehler, Beugung und Umbruch", () => {
    expect(namen("Grisini, Sbrinz")).toEqual(["Grissini", "Sbrinz"]);
    expect(namen("Kalbs-Involtini mit Rauchpaprika-Frischkäse auf Tomatenfoccacia")).toEqual(["Kalbs-Involtini", "Rauchpaprika-Frischkäse", "Tomatenfocaccia"]);
    expect(namen("Salat mit frischem Meerrettich und karamellisierten: Sonnenblumenkernen")).toEqual([null, "Meerrettich", "Karamellisierte Sonnenblumenkerne"]);
    expect(namen("Hirsch: Zwetschgen-Gel")).toEqual([null, "Zwetschgengel"]);
  });
  it("«Kalb: Tatar» ist Kalbstatar", () => expect(namen("Kalb: Tatar | knuspriges Tartelette")).toEqual(["Kalbstatar", "Tartelette knusprig"]));
  it("ganzes Gericht als Komponente geht vor den Teilen", () => expect(namen("Quiche mit Brokkoli und Pinienkernen")).toEqual(["Quiche mit Brokkoli und Pinienkernen (Apéro)"]));
});

describe("nur Vorschlag, nicht vorgewählt", () => {
  it.each([["Preiselbeerkompott", "Preiselbeergel"], ["Orange-Öl", "Orange"], ["Pilz-Risotto", "Risotto"], ["Vegane Rüeblitorte", "Rüeblitorte"], ["Rotkabis-Orangen-Salat", "Rotkabissalat"]])("%s ist nicht %s", (a, b) => {
    expect(passung(a, b)).toBeLessThan(SICHER);
  });
  it("Preiselbeeren wählt die Beere, nicht das Gel", () => expect(namen("Preiselbeeren")).toEqual(["Preiselbeere"]));
  it("veganes Gericht nimmt die vegane Komponente", () => {
    expect(namen("Polenta mit Waldpilzragout (vegan)")).toEqual([null, "Waldpilzragout vegan"]);
    expect(namen("Polenta mit Waldpilzragout")).toEqual([null, "Waldpilzragout"]);
  });
  it("Unbekanntes bleibt offen", () => expect(bestandteile("Baiser", liste)).toEqual([{ text: "Baiser", komponenteId: "", score: null, kandidaten: [] }]));
});

it("Suche und gleicher Name", () => {
  expect(komponenteSuchen(liste, "Grisini").map((k) => k.name)).toEqual(["Grissini"]);
  expect(komponentenTreffer("Grissini", liste)[0].score).toBe(1);
  expect(gleicherName(" GRISSINI ", liste)?.id).toBe("k0");
  expect(gleicherName("Grissini Rosmarin", liste)).toBeUndefined();
  expect(gleicherName("Kresse", [{ id: "a", name: "Kresse", kategorie: "Basis" }, { id: "b", name: "Kresse", kategorie: "Garnitur" }], "Garnitur")?.id).toBe("b");
});

describe("Auftragsbestätigung mit eigenen Blocktiteln", () => {
  const z = (x: number, ...spalten: string[]): Zeile => ({ x, spalten });
  const kopf = ["Einheit", "Anzahl", "Preis", "Total"];
  const e = lesen([
    z(42, "IHRE UND UNSERE FAKTEN"),
    z(42, "Art des Anlasses", "Apéro riche"),
    z(42, "GETRÄNKE", ...kopf),
    z(42, "Orangensaft"),
    z(42, "GALA FLYING DINNER", ...kopf),
    z(42, "Unsere Menu Empfehlung"),
    z(42, "Auf den Tischen verteilt"),
    z(42, "Grissini, Sbrinzmöckli"),
    z(42, "Cocktailspeisen"),
    z(42, "Kalbs-Involtini mit Rauchpaprika-Frischkäse"),
    z(42, "Wir rechnen mit 2.5 Häppchen pro Gast", "Personen", "100", "12.00", "1’200.00"),
    z(42, "TOTAL AUFWAND GALA FLYING DINNER approx.", "1’200.00"),
    z(230, "Menu Samstag"),
    z(42, "Menu Samstag (23.01.2027)", ...kopf),
    z(42, "Risotto", "In Pauschale"),
    z(42, "Getränke"),
    z(42, "Mineralwasser"),
    z(42, "INFRASTRUKTUR", ...kopf),
    z(42, "Stehtische"),
  ]) as BpEntwurf;
  it("liest die Speisen, keine Getränke, Titel und Möbel", () => {
    expect(e.gerichte.map((g) => [g.rubrik, g.name])).toEqual([
      ["Auf den Tischen verteilt", "Grissini, Sbrinzmöckli"],
      ["Cocktailspeisen", "Kalbs-Involtini mit Rauchpaprika-Frischkäse"],
      ["Menu Samstag (23.01.2027)", "Risotto"],
    ]);
  });
  it("Gang nach Zwischentitel", () => {
    expect(gangVorschlag({ rubrik: "Kleine Hauptgänge ab Livestation", name: "Rindsragout" })).toBe("Hauptgang");
    expect(gangVorschlag({ rubrik: "Vorspeisen", name: "Lachstatar" })).toBe("Vorspeise");
  });
  it("übergibt die bestehenden Komponenten nur bei eigenen Gerichten", () => {
    const zeilen = importZeilen(e, [{ id: "g1", name: "Risotto" }], ["Vorspeise", "Hauptgang"], liste);
    const r = importGerichte(zeilen) as { gerichte: { gericht_id: string | null; komponenten: string[] }[] };
    expect(r.gerichte.map((g) => [g.gericht_id, g.komponenten])).toEqual([[null, ["k0"]], [null, ["k4", "k5"]], ["g1", []]]);
  });
});
