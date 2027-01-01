import { describe, expect, it } from "vitest";
import { GRUPPEN, hauptnav, istKuechenSeite, istOeffentlich, navEintraege, SCANNEN, sichererPfad, unternav } from "../lib/navigation";

describe("Navigation", () => {
  it("markiert den Leitstand als aktiv", () => {
    expect(navEintraege("/").filter((x) => x.current)).toEqual([{ label: "Leitstand", href: "/", current: true }]);
  });

  it("markiert die Produktion als aktiv, mit und ohne Schrägstrich", () => {
    for (const pfad of ["/produktion", "/produktion/"]) expect(navEintraege(pfad).filter((x) => x.current).map((x) => x.label)).toEqual(["Produktion"]);
  });

  it("Unterseiten zählen zur Seite mit der längsten passenden Adresse", () => {
    const aktiv = (pfad: string) => navEintraege(pfad).filter((x) => x.current).map((x) => x.label);
    expect(aktiv("/produktion/wellen/")).toEqual(["Wellen"]);
    expect(aktiv("/produktion/stand/")).toEqual(["Stand"]);
    expect(aktiv("/einkauf/")).toEqual(["Einkaufsliste"]);
    expect(aktiv("/einkauf/preisliste/")).toEqual(["Preisliste"]);
    expect(aktiv("/heute/routinen/")).toEqual(["Routinen"]);
    expect(aktiv("/anlaesse/karte/")).toEqual(["Anlässe"]);
    expect(aktiv("/anlaesse/mep/")).toEqual(["Anlässe"]);
    expect(aktiv("/offerten/bearbeiten/")).toEqual(["Offerten"]);
    expect(aktiv("/packliste/ladeliste/")).toEqual(["Packen"]);
    expect(aktiv("/rezepte/bearbeiten")).toEqual(["Rezepte"]);
  });

  it("der Katalog heisst im Menü «Gerichte»", () => {
    expect(navEintraege("/katalog/").find((x) => x.current)?.label).toBe("Gerichte");
    expect(navEintraege("/systemzuteilung/").find((x) => x.current)?.label).toBe("Systemzuteilung");
  });

  it("nur die Anmeldung ist öffentlich", () => {
    expect(istOeffentlich("/anmelden/")).toBe(true);
    expect(istOeffentlich("/anmelden")).toBe(true);
    expect(istOeffentlich("/")).toBe(false);
  });
});

describe("Navigation in Bereichen", () => {
  it("hat fünf Bereiche in dieser Reihenfolge (Entscheid 16.12.2026)", () => {
    expect(GRUPPEN.map((g) => g.label)).toEqual(["Heute", "Anlässe", "Planung", "Rezepte", "Verwaltung"]);
  });

  it("jede Seite gehört zu genau einem Bereich; Scannen ist ein Knopf, kein Reiter", () => {
    const alle = GRUPPEN.flatMap((g) => g.bereiche.map((b) => b.href));
    expect(new Set(alle).size).toBe(alle.length);
    expect([...alle].sort()).toEqual(
      [
        "/", "/anlaesse/", "/benutzer/", "/bestellen/", "/einkauf/", "/einkauf/lieferanten/", "/einkauf/morgen/", "/einkauf/preisliste/", "/einkauf/zuordnen/", "/einkauf/zutaten/",
        "/heute/", "/heute/routinen/", "/katalog/", "/kueche/", "/lager/", "/offerten/", "/packen/", "/produktion/", "/produktion/aufwand/", "/produktion/auslastung/", "/produktion/kontrolle/", "/produktion/stand/", "/produktion/vorausplanung/",
        "/produktion/wellen/", "/rentabilitaet/", "/ressourcen/", "/rezepte/", "/stammdaten/", "/systemzuteilung/", "/temperatur/",
      ].sort(),
    );
    expect(alle).not.toContain(SCANNEN);
  });

  it("markiert den Bereich der aktuellen Seite und verlinkt auf dessen erste Seite", () => {
    expect(hauptnav("/katalog/").find((x) => x.current)).toEqual({ label: "Rezepte", href: "/rezepte/", current: true, farbe: "rezepte" });
    expect(hauptnav("/").filter((x) => x.current).map((x) => x.label)).toEqual(["Planung"]);
    expect(hauptnav("/produktion/stand/").find((x) => x.current)?.label).toBe("Anlässe");
    expect(hauptnav("/einkauf/zutaten/").find((x) => x.current)?.label).toBe("Verwaltung");
    expect(hauptnav("/e/").filter((x) => x.current)).toEqual([]);
  });

  it("zeigt die Reiter des Bereichs; genau einer ist aktiv", () => {
    expect(unternav("/einkauf/lieferanten/").map((x) => [x.label, x.current])).toEqual([
      ["Stammdaten", false], ["Lieferanten", true], ["Preisliste", false], ["Artikel zuordnen", false], ["Zutaten zuordnen", false], ["Routinen", false], ["Benutzer", false],
    ]);
    expect(unternav("/heute/").map((x) => [x.label, x.current])).toEqual([["Heute", true], ["Küchenpass", false], ["Packen", false], ["Lager", false], ["Temperaturen", false], ["Einkauf morgen", false], ["Bestellen", false]]);
    expect(unternav("/produktion/wellen/").map((x) => [x.label, x.current])).toEqual([
      ["Leitstand", false], ["Produktion", false], ["Vorausplanung", false], ["Auslastung", false], ["Kontrolle", false], ["Wellen", true], ["Aufwand", false], ["Einkaufsliste", false], ["Rentabilität", false],
    ]);
    expect(unternav("/anlaesse/bearbeiten/").map((x) => [x.label, x.current])).toEqual([["Anlässe", true], ["Offerten", false], ["Stand", false], ["Ressourcen", false]]);
    expect(unternav("/e/")).toEqual([]);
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
  it("gilt für die Seiten des Bereichs «Heute» und ihre Unterseiten", () => {
    expect(istKuechenSeite("/heute/")).toBe(true);
    expect(istKuechenSeite("/kueche")).toBe(true);
    expect(istKuechenSeite("/packliste/rollwagen/")).toBe(true);
    expect(istKuechenSeite("/bestellen/")).toBe(true);
    // Routinen sind Pflege und liegen unter «Verwaltung».
    expect(istKuechenSeite("/heute/routinen/")).toBe(false);
    expect(istKuechenSeite("/produktion/")).toBe(false);
    expect(istKuechenSeite("/")).toBe(false);
  });

  it("Küchenpass ist ein Reiter neben «Heute»", () => {
    expect(unternav("/kueche/").filter((x) => x.current).map((x) => x.label)).toEqual(["Küchenpass"]);
    expect(hauptnav("/kueche/").find((x) => x.current)?.label).toBe("Heute");
  });
});
