import { describe, expect, it } from "vitest";
import { hauptnav, unternav } from "../lib/navigation";
import { darf, ohnePreis, sichtbar, stufeAus, stufeLabel } from "../lib/stufe";

describe("Stufen", () => {
  it("Küche plant nicht und sieht keine Preise; Admin und Benutzer beides", () => {
    expect([darf("kueche", "planen"), darf("kueche", "preise")]).toEqual([false, false]);
    expect([darf("benutzer", "planen"), darf("benutzer", "preise")]).toEqual([true, true]);
    expect([darf("admin", "planen"), darf("admin", "preise")]).toEqual([true, true]);
  });
  it("Küche sieht keine Offerten, Rentabilität, Ressourcen, Stammdaten, Benutzer und keine Seiten zum Zuordnen oder Bearbeiten", () => {
    for (const p of ["/offerten/", "/offerten/bearbeiten/", "/rentabilitaet/", "/ressourcen/", "/stammdaten/", "/benutzer/", "/einkauf/zuordnen/", "/einkauf/zutaten/", "/einkauf/lieferanten/", "/einkauf/preisliste/", "/rezepte/bearbeiten/", "/anlaesse/karte/"]) {
      expect(sichtbar("kueche", p), p).toBe(false);
      expect(sichtbar("benutzer", p), p).toBe(true);
    }
    for (const p of ["/", "/produktion/", "/produktion/wellen/", "/produktion/aufwand/", "/kueche/", "/lager/", "/temperatur/", "/einkauf/", "/rezepte/", "/katalog/", "/systemzuteilung/", "/anlaesse/", "/anlaesse/bearbeiten/"]) {
      expect(sichtbar("kueche", p), p).toBe(true);
    }
  });
  it("Unbekannte Antwort der Datenbank gilt als tiefste Stufe", () => {
    expect([stufeAus("admin"), stufeAus("benutzer"), stufeAus("kueche"), stufeAus("scannen"), stufeAus(null), stufeAus("chef")]).toEqual(["admin", "benutzer", "kueche", "scannen", "scannen", "scannen"]);
    expect(stufeLabel("kueche")).toBe("Küche");
    expect(stufeLabel("scannen")).toBe("Scannen");
  });
  it("Scannen plant nicht, sieht keine Preise und nur Scannen, Packliste und Nachschlagen", () => {
    expect([darf("scannen", "planen"), darf("scannen", "preise")]).toEqual([false, false]);
    for (const p of ["/", "/produktion/", "/kueche/", "/lager/", "/temperatur/", "/einkauf/", "/rezepte/", "/katalog/", "/systemzuteilung/", "/anlaesse/", "/offerten/", "/benutzer/", "/stammdaten/", "/eine-neue-seite/", "/einkauf/zutaten/"]) {
      expect(sichtbar("scannen", p), p).toBe(false);
    }
    for (const p of ["/packen/", "/scannen/", "/packliste/", "/e/", "/e"]) {
      expect(sichtbar("scannen", p), p).toBe(true);
    }
  });
  it("Navigation für Scannen: nur Packen; Scannen ist der Knopf in der Kopfzeile", () => {
    expect(hauptnav("/packliste/", "scannen").map((x) => [x.label, x.href, x.current])).toEqual([["Heute", "/packen/", true]]);
    // Eine einzige Seite im Bereich: keine Reiter.
    expect(unternav("/packliste/", "scannen")).toEqual([]);
    expect(sichtbar("scannen", "/scannen/")).toBe(true);
    expect(sichtbar("scannen", "/bestellen/")).toBe(false);
    expect(sichtbar("kueche", "/bestellen/")).toBe(true);
  });
  it("Navigation für Küche: vier Bereiche, ohne Verwaltung, Offerten und Ressourcen", () => {
    expect(hauptnav("/kueche/", "kueche").map((x) => [x.label, x.href, x.current])).toEqual([
      ["Heute", "/heute/", true], ["Anlässe", "/anlaesse/", false], ["Planung", "/", false], ["Rezepte", "/rezepte/", false],
    ]);
    expect(unternav("/kueche/", "kueche").map((x) => x.label)).toEqual(["Heute", "Küchenpass", "Packen", "Lager", "Temperaturen", "Einkauf morgen", "Bestellen"]);
    expect(unternav("/anlaesse/", "kueche").map((x) => x.label)).toEqual(["Anlässe", "Stand"]);
    expect(unternav("/einkauf/", "kueche").map((x) => x.label)).toEqual(["Leitstand", "Produktion", "Vorausplanung", "Auslastung", "Kontrolle", "Wellen", "Aufwand", "Einkaufsliste"]);
    // Routinen sieht die Küche über den Knopf auf «Heute»; im Menü steht dafür kein Bereich «Verwaltung».
    expect(sichtbar("kueche", "/heute/routinen/")).toBe(true);
    expect(unternav("/heute/routinen/", "kueche")).toEqual([]);
    expect(hauptnav("/heute/routinen/", "kueche").filter((x) => x.current)).toEqual([]);
  });
  it("Ohne Stufe und für Planer und Admin: alle Bereiche und Reiter", () => {
    expect(hauptnav("/", "benutzer")).toEqual(hauptnav("/"));
    expect(unternav("/einkauf/lieferanten/", "admin")).toEqual(unternav("/einkauf/lieferanten/"));
    expect(unternav("/heute/routinen/", "benutzer").map((x) => x.label)).toContain("Routinen");
  });
  it("Herleitung ohne Preise: Beträge fallen weg, Mengen und Namen bleiben", () => {
    expect(ohnePreis("Preiselbeeren: 2 kg × CHF 9.50 = CHF 19.00")).toBe("Preiselbeeren: 2 kg");
    expect(ohnePreis("3 Zutaten × Faktor 2.5; Kosten CHF 12.00")).toBe("3 Zutaten × Faktor 2.5");
    expect(ohnePreis("3 Zutaten; Kosten [Preis], weil unvollständig")).toBe("3 Zutaten");
    expect(ohnePreis("1.2 kg + 5 % Verlust; [Preis]")).toBe("1.2 kg + 5 % Verlust");
    // Unbekannte Form mit Betrag: lieber nichts zeigen.
    expect(ohnePreis("Total CHF 5.00")).toBe("–");
    expect(ohnePreis(null)).toBe("–");
  });
});
