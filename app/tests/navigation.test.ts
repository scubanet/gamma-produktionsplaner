import { describe, expect, it } from "vitest";
import { GRUPPEN, hauptnav, istKuechenSeite, istOeffentlich, navEintraege, seitenTabs, sichererPfad, unternav } from "../lib/navigation";

describe("Navigation", () => {
  it("markiert den Leitstand als aktiv", () => {
    const e = navEintraege("/");
    expect(e[0]).toEqual({ label: "Leitstand", href: "/", current: true });
  });

  it("markiert den Produktionsplan als aktiv, mit und ohne Schrägstrich", () => {
    for (const pfad of ["/produktion", "/produktion/"]) {
      const e = navEintraege(pfad);
      expect(e.find((x) => x.current)?.label).toBe("Produktionsplan");
    }
  });

  it("markiert die Systemzuteilung als aktiv", () => {
    expect(navEintraege("/systemzuteilung/").find((x) => x.current)?.label).toBe("Systemzuteilung");
  });

  it("Anlässe sind erreichbar, auch Unterseiten", () => {
    expect(navEintraege("/anlaesse/karte/").find((x) => x.current)?.label).toBe("Anlässe");
  });

  it("Offerten sind erreichbar", () => {
    expect(navEintraege("/offerten/").find((x) => x.current)?.label).toBe("Offerten");
    expect(navEintraege("/offerten/bearbeiten/").filter((x) => x.current).map((x) => x.label)).toEqual(["Offerten"]);
  });

  it("Katalog und Rezepte sind erreichbar", () => {
    expect(navEintraege("/katalog/").find((x) => x.current)?.label).toBe("Katalog");
    expect(navEintraege("/rezepte").find((x) => x.current)?.label).toBe("Rezepte");
  });

  it("alle Bereiche sind gebaut", () => {
    expect(navEintraege("/").filter((x) => x.disabled)).toEqual([]);
    expect(navEintraege("/stammdaten/").find((x) => x.current)?.label).toBe("Stammdaten");
  });

  it("nur die Anmeldung ist öffentlich", () => {
    expect(istOeffentlich("/anmelden/")).toBe(true);
    expect(istOeffentlich("/anmelden")).toBe(true);
    expect(istOeffentlich("/")).toBe(false);
  });
});

describe("Navigation in Bereichen", () => {
  it("hat sieben Bereiche in dieser Reihenfolge", () => {
    expect(GRUPPEN.map((g) => g.label)).toEqual(["Leitstand", "Verkauf", "Produktion", "Küche heute", "Grundlagen", "Auswertung", "Verwaltung"]);
  });

  it("jede Seite gehört zu genau einem Bereich", () => {
    const alle = GRUPPEN.flatMap((g) => g.bereiche.map((b) => b.href));
    expect([...alle].sort()).toEqual(
      ["/", "/anlaesse/", "/benutzer/", "/bestellen/", "/einkauf/", "/heute/", "/katalog/", "/lager/", "/offerten/", "/packliste/", "/produktion/", "/rentabilitaet/", "/ressourcen/", "/rezepte/", "/scannen/", "/stammdaten/", "/systemzuteilung/", "/temperatur/"].sort(),
    );
  });

  it("markiert den Bereich der aktuellen Seite und verlinkt auf dessen erste Seite", () => {
    expect(hauptnav("/katalog/").find((x) => x.current)).toEqual({ label: "Grundlagen", href: "/rezepte/", current: true });
    expect(hauptnav("/").filter((x) => x.current).map((x) => x.label)).toEqual(["Leitstand"]);
  });

  it("Unterseiten zählen zum Bereich", () => {
    expect(hauptnav("/produktion/wellen").find((x) => x.current)?.label).toBe("Produktion");
  });

  it("zeigt die Seiten des Bereichs, ausser er hat nur eine", () => {
    expect(unternav("/einkauf/lieferanten/").map((x) => [x.label, x.current])).toEqual([["Produktionsplan", false], ["Ressourcen", false], ["Einkauf", true]]);
    expect(unternav("/heute/").map((x) => [x.label, x.current])).toEqual([["Heute", true], ["Lager", false], ["Temperaturen", false], ["Packliste", false], ["Bestellen", false], ["Scannen", false]]);
    expect(unternav("/")).toEqual([]);
    expect(unternav("/rentabilitaet/")).toEqual([]);
  });

  it("Ansichten einer Seite: genau eine ist aktiv", () => {
    expect(seitenTabs("/produktion/wellen/").filter((x) => x.current).map((x) => x.label)).toEqual(["Wellen"]);
    expect(seitenTabs("/produktion/").filter((x) => x.current).map((x) => x.label)).toEqual(["Liste"]);
    expect(seitenTabs("/rezepte/")).toEqual([]);
    expect(seitenTabs("/einkauf/zutaten/").map((x) => [x.label, x.current])).toEqual([["Einkaufsliste", false], ["Lieferanten", false], ["Preisliste", false], ["Artikel zuordnen", false], ["Zutaten zuordnen", true]]);
  });

  it("Ziel nach der Anmeldung: nur Pfade dieser App", () => {
    expect(sichererPfad("/produktion/wellen/?id=1")).toBe("/produktion/wellen/?id=1");
    expect(sichererPfad(null)).toBe("/");
    expect(sichererPfad("")).toBe("/");
    expect(sichererPfad("https://fremd.example/")).toBe("/");
    expect(sichererPfad("//fremd.example/")).toBe("/");
    expect(sichererPfad("/\\fremd.example/")).toBe("/");
    expect(sichererPfad("/\tfremd")).toBe("/");
    expect(sichererPfad("javascript:alert(1)")).toBe("/");
  });
});

describe("Küchenmodus", () => {
  it("gilt für die Seiten von «Küche heute» und ihre Unterseiten", async () => {
    const { istKuechenSeite } = await import("../lib/navigation");
    expect(istKuechenSeite("/heute/")).toBe(true);
    expect(istKuechenSeite("/heute/routinen/")).toBe(true);
    expect(istKuechenSeite("/kueche")).toBe(true);
    expect(istKuechenSeite("/produktion/")).toBe(false);
    expect(istKuechenSeite("/")).toBe(false);
  });

  it("Küchenpass liegt unter «Heute» (U3)", () => {
    expect(unternav("/kueche/").filter((x) => x.current).map((x) => x.label)).toEqual(["Heute"]);
    expect(hauptnav("/kueche/").find((x) => x.current)?.label).toBe("Küche heute");
    expect(seitenTabs("/kueche/").map((x) => [x.label, x.current])).toEqual([["Heute", false], ["Küchenpass", true]]);
    expect(seitenTabs("/heute/").map((x) => [x.label, x.current])).toEqual([["Heute", true], ["Küchenpass", false]]);
    expect(istKuechenSeite("/kueche/")).toBe(true);
  });
});
