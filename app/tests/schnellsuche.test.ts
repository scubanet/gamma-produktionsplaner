import { describe, expect, it } from "vitest";
import { kern, KUECHENWOERTER, PRO_GRUPPE, rang, trefferGruppen, type SuchDaten } from "../lib/schnellsuche";
import { suchSeiten } from "../lib/navigation";

const daten: SuchDaten = {
  seiten: suchSeiten("admin"),
  anlaesse: [
    { id: "a1", name: "Spengler Cup 2025", nummer: null, kunde: "HCD", datum: "2025-12-26", status: "abgerechnet" },
    { id: "a2", name: "Spengler Cup 2026", nummer: "4711", kunde: "HCD", datum: "2026-12-26", status: "bestaetigt" },
    { id: "a3", name: "Weihnachtsessen Hockey Club Davos", nummer: null, kunde: "HCD", datum: "2026-12-20", status: "bestaetigt" },
  ],
  rezepte: [
    { slug: "coq-au-vin", name: "Coq au Vin", untertitel: null, status: "entwurf" },
    { slug: "kalbshackbraten", name: "Kalbshackbraten", untertitel: null, status: "freigegeben" },
  ],
  gerichte: [{ id: "g1", name: "Vitello tonnato", code: "SC46", kategorie: "Vorspeise" }],
  komponenten: [
    { id: "k1", name: "Bündner Trockenfleisch", kategorie: "Basiskomponenten", nr: 12 },
    { id: "k2", name: "Tatarfleisch Rind", kategorie: "Fleisch", nr: 627 },
    { id: "k3", name: "Sauce für Tatar", kategorie: "Sauce", nr: 625 },
  ],
};

const titel = (suche: string, stufe: "admin" | "kueche" = "admin") =>
  trefferGruppen(daten, suche, stufe).map((g) => [g.label, g.items.map((i) => i.title)]);

describe("Schnellsuche", () => {
  it("leere Suche zeigt nichts", () => {
    expect(trefferGruppen(daten, "  ", "admin")).toEqual([]);
  });

  it("findet ohne Umlaut und Grossschreibung", () => {
    expect(titel("bundner")).toEqual([["Komponenten", ["Bündner Trockenfleisch"]]]);
  });

  it("Produktnummer in jeder Schreibweise", () => {
    for (const s of ["P0627", "p0627", "627"]) expect(titel(s)).toEqual([["Komponenten", ["Tatarfleisch Rind"]]]);
  });

  it("Name, der mit der Suche beginnt, vor Treffern mitten im Namen", () => {
    expect(titel("tatar")).toEqual([["Komponenten", ["Tatarfleisch Rind", "Sauce für Tatar"]]]);
  });

  it("Anlässe: der neuste zuerst, Kunde zählt mit", () => {
    expect(titel("spengler")[0]).toEqual(["Anlässe", ["Spengler Cup 2026", "Spengler Cup 2025"]]);
    expect(titel("hcd")[0][1]).toHaveLength(3);
  });

  it("Gerichtcode und Seiten", () => {
    expect(titel("sc46")).toEqual([["Gerichte", ["Vitello tonnato"]]]);
    expect(titel("preisliste")).toEqual([["Seiten", ["Preisliste"]]]);
  });

  it("Ziele, die die Stufe nicht sieht, fallen weg", () => {
    expect(titel("preisliste", "kueche")).toEqual([]);
    expect(trefferGruppen({ ...daten, seiten: suchSeiten("kueche") }, "preisliste", "kueche")).toEqual([]);
  });

  it("Links zu Rezept, Anlass und Komponente", () => {
    const g = trefferGruppen(daten, "coq", "admin");
    expect(g[0].items[0]).toMatchObject({ href: "/rezepte/?r=coq-au-vin", meta: expect.stringContaining("Rezept") });
    expect(trefferGruppen(daten, "2026", "admin")[0].items[0].href).toBe("/anlaesse/bearbeiten/?id=a2");
    expect(trefferGruppen(daten, "tatarfleisch", "admin")[0].items[0].href).toBe("/systemzuteilung/?k=k2");
  });

  it("höchstens PRO_GRUPPE Treffer pro Gruppe", () => {
    const viele = { ...daten, komponenten: Array.from({ length: 20 }, (_, i) => ({ id: `x${i}`, name: `Salz ${i}`, kategorie: "Gewürz", nr: null })) };
    expect(trefferGruppen(viele, "salz", "admin")[0].items).toHaveLength(PRO_GRUPPE);
  });

  it("Rang: genau vor Anfang vor Wortanfang vor irgendwo", () => {
    expect(rang("salz", "Salz")).toBe(0);
    expect(rang("salz", "Salzkartoffeln")).toBe(1);
    expect(rang("salz", "Meer-Salz")).toBe(2);
    expect(rang("alz", "Salz")).toBe(3);
    expect(rang("pfeffer", "Salz")).toBeNull();
  });

  it("Küchenwörter führen zur Seite, auch wenn sie anders heisst", () => {
    expect(titel("etiketten")).toEqual([["Seiten", ["Küchenpass", "Lager"]]]);
    expect(titel("Etiketten drucken")[0]).toEqual(["Seiten", ["Küchenpass"]]);
    expect(titel("haltbarkeit")).toEqual([["Seiten", ["Systemzuteilung"]]]);
    // Zu kurz für ein Küchenwort: «ei» zeigt nicht wegen «einpacken» die Packliste.
    expect(titel("ein").flatMap(([, t]) => t)).toContain("Packen");
    expect(titel("ei").flatMap(([, t]) => t)).not.toContain("Packen");
  });

  it("Küchenwörter nur für Seiten, die es im Menü gibt", () => {
    const seiten = suchSeiten("admin").map((s) => s.href);
    expect(Object.keys(KUECHENWOERTER).filter((h) => !seiten.includes(h))).toEqual([]);
  });

  it("gesprochene Sätze: Füllwörter und Satzzeichen zählen nicht", () => {
    expect(kern("Zeig mir bitte das Rezept von Coq au Vin.")).toEqual({ woerter: ["coq", "au", "vin"], art: "Rezepte" });
    expect(titel("Zeig mir bitte das Rezept von Coq au Vin.")).toEqual([["Rezepte", ["Coq au Vin"]]]);
    expect(titel("Was muss ich heute machen?")[0][1]).toContain("Heute");
    expect(titel("Wo finde ich die Sauce für Tatar?")).toEqual([["Komponenten", ["Sauce für Tatar"]]]);
    expect(titel("Produkt 627")).toEqual([["Komponenten", ["Tatarfleisch Rind"]]]);
    expect(titel("Bitte zeig mir")).toEqual([]);
  });

  it("zwei Dinge in einem Satz: beide kommen, pro Gruppe die besten", () => {
    expect(titel("Kalbshackbraten für den Spengler Cup 2026")).toEqual([
      ["Anlässe", ["Spengler Cup 2026"]],
      ["Rezepte", ["Kalbshackbraten"]],
    ]);
    // Mit «Rezept» nur das Rezept.
    expect(titel("Rezept Kalbshackbraten Spengler Cup")).toEqual([["Rezepte", ["Kalbshackbraten"]]]);
  });

  it("gesperrte Seiten auch über Küchenwörter nicht", () => {
    expect(titel("Zeig mir die Preise", "kueche")).toEqual([]);
  });
});
