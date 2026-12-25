import { describe, expect, it } from "vitest";
import {
  bezeichnungAus,
  datumAus,
  gangVorschlag,
  importGerichte,
  importZeilen,
  katalogVorschlag,
  lesen,
  titelAus,
  zeilenAus,
  type BpEntwurf,
  type Zeile,
} from "../lib/bp-import";
import { aehnlichkeit } from "../lib/aehnlichkeit";

// Nachgebaute Blätter im Aufbau von Bp Event (erfundene Namen, Orte und Personen).
const z = (x: number, ...spalten: string[]): Zeile => ({ x, spalten });
const leer = () => [z(113.4, "|"), z(113.4, "|"), z(113.4, "|", "Sauce:", "Garnitur:")];

const MEP: Zeile[] = [
  z(28.4, "Muster AG_ Cocktail_ Zug_ 10.12.26", "Donnerstag, 10. Dezember 2026"),
  z(28.4, "Ort:", "Musterhalle, Seestrasse 1, 6300 Zug"),
  z(113.4, "Seestrasse 1"),
  z(113.4, "6300 Zug"),
  z(28.4, "Anzahl Gäste: 40pax"),
  z(28.4, "Zeiten"),
  z(28.4, "Abfahrt: 15:45 Uhr", "Eintreffen: 19:00"),
  z(28.4, "Köche: 2", "Start Cocktailspeisen: 19:00 Uhr"),
  z(28.4, "Küchenleitung: Max Muster", "Schluss ca.: 22:00"),
  z(28.4, "Allergien:"),
  z(28.4, "WICHTIG:", "Brot wird geliefert:"),
  z(113.4, "bitte degustieren."),
  z(32, "Pesonalessen:für 7pax Sandwich vorbereiten"),
  z(28.4, "Wir rechnen mit 11 Fingerfood pro Gast"),
  z(28.4, "COCKTAIL flying serviert"),
  z(32, "Silber Tray", "|Kalb"),
  z(113.4, "|Tatar | knuspriges Tartelette"),
  ...leer(),
  z(31.9, "Silber Tray", "|Saibling"),
  z(113.4, "|Canelloni | Dillcreme"),
  ...leer(),
  z(28.3, "Garnituren nur in Rot und Weiss! keine weiteren Farben."),
  z(31.9, "Silber Tray", "|Éclair"),
  z(113.4, "|Tonka-Schokoladencrème"),
  ...leer(),
  z(28.4, "Sweets"),
  z(28.4, "Präsentationsart: auf Etagere"),
  z(32, "17x17 flach", "|Mini Cinnamon Rolls"),
  z(32, "Etagere", "|"),
  ...leer(),
];

const AUFTRAG: Zeile[] = [
  z(40, "IHRE UND UNSERE FAKTEN"),
  z(40, "Art des Anlasses", "Weihnachtsessen Team"),
  z(40, "Datum", "Montag, 7. Dezember 2026"),
  z(40, "Zeit", "18:00 - 22:30 Uhr"),
  z(40, "Ort", "Musterhof"),
  z(150, "Dorfstrasse 2"),
  z(150, "6330 Cham"),
  z(40, "Anzahl Gäste", "60 Personen"),
  z(40, "Kunde", "Muster AG"),
  z(40, "DINNER", "Einheit", "Preis"),
  z(40, "MENU WINTER"),
  z(40, "Wir freuen uns, Ihnen dieses Menü zu servieren und wünschen einen schönen Abend."),
  z(40, "Harvest Salad"),
  z(40, "Jungblattsalat | Ciderdressing | Nüsse"),
  z(40, "Turkey Roast | Kräuterfüllung | Cranberry"),
  z(40, "Schokoladen-", ),
  z(40, "Preis pro Person", "Person", "89.00"),
  z(40, "Geschätzter Aufwand", "Std", "12.00"),
  z(40, "GETRÄNKE", "Einheit", "Preis"),
  z(40, "Mineral", "Fl", "6.00"),
];

describe("zeilenAus", () => {
  it("gruppiert nach Höhe, trennt Spalten bei Abstand und lässt Fusszeilen weg", () => {
    const zeilen = zeilenAus([
      [
        { str: "Ort:", x: 28, y: 700, w: 15 },
        { str: "Halle", x: 113, y: 700.5, w: 20 },
        { str: "Mini", x: 32, y: 680, w: 15 },
        { str: "Gipfeli", x: 49, y: 680, w: 25 },
        { str: "Seite 1 / 2", x: 500, y: 20, w: 40 },
      ],
    ]);
    expect(zeilen).toEqual([
      { x: 28, spalten: ["Ort:", "Halle"] },
      { x: 32, spalten: ["Mini Gipfeli"] },
    ]);
  });
});

describe("Datum und Titel", () => {
  it("liest das lange Datum", () => {
    expect(datumAus("Sonntag, 13. Dezember 2026")).toBe("2026-12-13");
    expect(datumAus("Mittwoch 3. März 2027")).toBe("2027-03-03");
    expect(datumAus("13.12.26")).toBe("");
  });
  it("Titel ohne Datum und Unterstriche", () => {
    expect(titelAus("Muster AG_ Cocktail_ Zug_ 10.12.26Donnerstag, 10. Dezember 2026")).toBe("Muster AG Cocktail Zug");
    expect(titelAus("Boutique_BR_13.12.26")).toBe("Boutique BR");
  });
});

describe("MEP-Sheet", () => {
  const e = lesen(MEP) as BpEntwurf;
  it("Kopf", () => {
    expect(e.format).toBe("mep");
    expect(e.name).toBe("Muster AG Cocktail Zug");
    expect(e.datum).toBe("2026-12-10");
    expect(e.gaeste).toBe(40);
    expect(e.ort).toBe("Musterhalle, Seestrasse 1, 6300 Zug");
    expect(e.personalessen).toEqual({ text: "für 7pax Sandwich vorbereiten", personen: 7 });
  });
  it("Kopf der Mep-Liste", () => {
    expect(e.mep).toEqual({
      abfahrt: "15:45",
      eintreffen: "19:00",
      ablauf: "Start Cocktailspeisen 19:00 · Schluss ca. 22:00",
      koeche: "2",
      kuechenleitung: "Max Muster",
      allergien: "",
      personalessen: "für 7pax Sandwich vorbereiten",
      wichtig: "Brot wird geliefert: bitte degustieren.",
    });
  });
  it("Gerichte mit Rubrik, Beschreibung und Geschirr", () => {
    expect(e.gerichte.map((g) => [g.rubrik, g.name, g.beschreibung, g.geschirr])).toEqual([
      ["COCKTAIL flying serviert", "Kalb", "Tatar | knuspriges Tartelette", "Silber Tray"],
      ["COCKTAIL flying serviert", "Saibling", "Canelloni | Dillcreme", "Silber Tray"],
      ["COCKTAIL flying serviert", "Éclair", "Tonka-Schokoladencrème", "Silber Tray"],
      ["Sweets", "Mini Cinnamon Rolls", "", "17x17 flach, Etagere"],
    ]);
  });
  it("Hinweise in der Bemerkung, leere Felder weggelassen", () => {
    expect(e.bemerkung).toContain("Aus MEP-Sheet (Bp Event)");
    expect(e.bemerkung).toContain("Abfahrt: 15:45 Uhr, Eintreffen: 19:00");
    expect(e.bemerkung).toContain("Wir rechnen mit 11 Fingerfood pro Gast");
    expect(e.bemerkung).toContain("Garnituren nur in Rot und Weiss!");
    expect(e.bemerkung).not.toContain("Allergien");
  });
});

describe("Auftragsbestätigung", () => {
  const e = lesen(AUFTRAG) as BpEntwurf;
  it("Kopf", () => {
    expect(e.format).toBe("auftrag");
    expect(e.name).toBe("Weihnachtsessen Team");
    expect(e.datum).toBe("2026-12-07");
    expect(e.gaeste).toBe(60);
    expect(e.kunde).toBe("Muster AG");
    expect(e.ort).toBe("Musterhof, Dorfstrasse 2, 6330 Cham");
    expect(e.bemerkung).toBe("Aus Auftragsbestätigung (Bp Event); Zeit: 18:00 - 22:30 Uhr");
  });
  it("Speisen ohne Fliesstext, Preiszeilen und Getränke", () => {
    expect(e.gerichte.map((g) => [g.rubrik, g.name, g.beschreibung])).toEqual([
      ["MENU WINTER", "Harvest Salad", "Jungblattsalat | Ciderdressing | Nüsse"],
      ["MENU WINTER", "Turkey Roast", "Kräuterfüllung | Cranberry"],
      ["MENU WINTER", "Schokoladen-", ""],
    ]);
  });
});

it("meldet ein unbekanntes PDF", () => {
  expect(lesen([z(10, "Tasting-Karte"), z(10, "Kürbis")])).toHaveProperty("fehler");
});

describe("Vorschläge", () => {
  it("Gang", () => {
    expect(gangVorschlag({ rubrik: "Sweets", name: "Mini Cinnamon Rolls" })).toBe("Dessert");
    expect(gangVorschlag({ rubrik: "Flying Brunch", name: "Mini Gipfeli" })).toBe("Brot");
    expect(gangVorschlag({ rubrik: "MENU WINTER", name: "Turkey Roast" })).toBe("Hauptgang");
    expect(gangVorschlag({ rubrik: "COCKTAIL", name: "Kalb" })).toBe("Vorspeise");
  });
  it("Bezeichnung", () => {
    expect(bezeichnungAus({ rubrik: "", name: "Kalb", beschreibung: "Tatar", geschirr: "Silber Tray" })).toBe("Kalb: Tatar");
    expect(bezeichnungAus({ rubrik: "", name: "Kalb", beschreibung: "", geschirr: "" })).toBe("Kalb");
  });
  it("Katalog ab Ähnlichkeit 0.6, Präfix GW/SC egal", () => {
    expect(aehnlichkeit("Mini Gipfeli", "mini gipfeli")).toBe(1);
    const katalog = [
      { id: "a", name: "GW12 Mini Gipfeli" },
      { id: "b", name: "Rindsfilet" },
    ];
    expect(katalogVorschlag("Mini Gipfeli", katalog)?.id).toBe("a");
    expect(katalogVorschlag("Kalb", katalog)).toBeNull();
  });
});

describe("Prüftabelle", () => {
  const e = lesen(MEP) as BpEntwurf;
  const zeilen = importZeilen(e, [{ id: "k1", name: "Mini Cinnamon Rolls" }], ["Vorspeise", "Hauptgang", "Dessert", "Brot"]);
  it("eine Zeile je Gericht und das Personalessen", () => {
    expect(zeilen).toHaveLength(5);
    expect(zeilen[3]).toMatchObject({ gerichtId: "k1", gang: "Dessert", anteil: "100" });
    expect(zeilen[0]).toMatchObject({ gerichtId: "", bezeichnung: "Kalb: Tatar | knuspriges Tartelette", geschirr: "Silber Tray" });
    expect(zeilen[4]).toMatchObject({ key: "personal", gang: "Hauptgang", anteil: "17.5" });
  });
  it("übergibt nur angehakte Gerichte, Anteil als Bruch", () => {
    const r = importGerichte(zeilen.map((x, i) => ({ ...x, uebernehmen: i !== 1 })));
    expect("gerichte" in r && r.gerichte.map((g) => [g.gericht_id, g.anteil, g.geschirr])).toEqual([
      [null, 1, "Silber Tray"],
      [null, 1, "Silber Tray"],
      ["k1", 1, "17x17 flach, Etagere"],
      [null, 0.175, null],
    ]);
  });
  it("prüft den Anteil", () => {
    expect(importGerichte([{ ...zeilen[0], anteil: "0" }])).toHaveProperty("fehler");
    expect(importGerichte([{ ...zeilen[0], anteil: "120" }])).toHaveProperty("fehler");
    expect(importGerichte([{ ...zeilen[0], uebernehmen: false, anteil: "" }])).toEqual({ gerichte: [] });
  });
});
