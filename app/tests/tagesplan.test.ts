import { describe, expect, it } from "vitest";
import { besetzungNeu, montagVon, nurPerson, personText, stunden, wochenTage, zeitEingabe, zeitKurz, zuteilbar, zuteilungAnwenden, type Mitarbeiter, type Zuteilung } from "../lib/tagesplan";
import type { TagesZeile } from "../lib/tagesliste";

const z = (schluessel: string, zustaendig: string | null = null) => ({ schluessel, zustaendig, rolle: "Koch", bereich: "produktion" }) as unknown as TagesZeile;
const m = (p: Partial<Mitarbeiter>): Mitarbeiter =>
  ({ id: "m", name: "X", posten: "Küche", art: "fest", beginn: "08:00:00", ende: "18:00:00", pause_min: 60, aktiv: true, reihenfolge: 0, bemerkung: null, ...p }) as Mitarbeiter;

describe("Zuteilung auf Heute", () => {
  const zu = new Map<string, Zuteilung>([["a", { schluessel: "a", mitarbeiter_id: "m1", name: "David" }]]);

  it("legt die zugeteilte Person über «zuständig», der Rest bleibt", () => {
    const r = zuteilungAnwenden([z("a", "Finn"), z("b", "Finn"), z("c")], zu);
    expect(r.map((x) => x.zustaendig)).toEqual(["David", "Finn", null]);
  });

  it("filtert auf die Zeilen einer Person, leer = alle", () => {
    expect(nurPerson([z("a"), z("b")], "David", zu).map((x) => x.schluessel)).toEqual(["a"]);
    expect(nurPerson([z("a"), z("b")], "", zu)).toHaveLength(2);
  });
});

describe("Stunden pro Person", () => {
  it("zeigt Stunden mit einer Stelle", () => {
    expect(stunden(390)).toBe("6.5 h");
    expect(stunden(540)).toBe("9 h");
    expect(stunden(-60)).toBe("−1 h");
    expect(stunden(null)).toBe("–");
  });

  it("schreibt zugeteilt von Arbeitszeit, ohne Besetzung nur zugeteilt", () => {
    expect(personText({ da: true, arbeit_min: 540, zugeteilt_min: 270, zeilen: 4, ohne_zeit: 1 })).toBe("4.5 h von 9 h zugeteilt (4 Aufgaben, 1 ohne Zeit)");
    expect(personText({ da: false, arbeit_min: null as unknown as number, zugeteilt_min: 30, zeilen: 1, ohne_zeit: 0 })).toBe("0.5 h zugeteilt (1 Aufgabe)");
  });
});

describe("Wer zum Zuteilen angeboten wird", () => {
  const liste = [m({ id: "p", name: "Urs", posten: "Patisserie" }), m({ id: "k2", name: "Manuel", reihenfolge: 3 }), m({ id: "k1", name: "Finn", reihenfolge: 2 }), m({ id: "x", name: "Marco", aktiv: false })];

  it("ohne Besetzung alle Aktiven, Küche vor Patisserie", () => {
    const r = zuteilbar(liste, []);
    expect(r.da.map((x) => x.name)).toEqual(["Finn", "Manuel", "Urs"]);
    expect(r.weitere).toEqual([]);
  });

  it("mit Besetzung zuerst die Eingeteilten", () => {
    const r = zuteilbar(liste, [{ mitarbeiter_id: "p", da: true }]);
    expect(r.da.map((x) => x.name)).toEqual(["Urs"]);
    expect(r.weitere.map((x) => x.name)).toEqual(["Finn", "Manuel"]);
  });
});

describe("Wochenraster", () => {
  it("findet den Montag, auch vom Sonntag aus", () => {
    expect(montagVon("2026-12-23")).toBe("2026-12-21");
    expect(montagVon("2026-12-21")).toBe("2026-12-21");
    expect(montagVon("2026-12-27")).toBe("2026-12-21");
  });

  it("gibt Mo–Fr oder Mo–So", () => {
    expect(wochenTage("2026-12-21", false)).toEqual(["2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25"]);
    expect(wochenTage("2026-12-21", true)).toHaveLength(7);
  });

  it("übernimmt die Zeiten der Stammliste", () => {
    expect(besetzungNeu(m({ id: "k1" }), "2026-12-21")).toEqual({ tag: "2026-12-21", mitarbeiter_id: "k1", beginn: "08:00", ende: "18:00", pause_min: 60 });
    expect(zeitKurz("07:30:00")).toBe("07:30");
  });

  it("prüft Zeiten", () => {
    expect(zeitEingabe({ beginn: "08:00", ende: "12:00", pause: "" })).toEqual({ beginn: "08:00", ende: "12:00", pause_min: 0 });
    expect(zeitEingabe({ beginn: "12:00", ende: "08:00", pause: "0" })).toEqual({ fehler: "Ende muss nach dem Beginn liegen." });
    expect(zeitEingabe({ beginn: "8", ende: "12:00", pause: "0" })).toHaveProperty("fehler");
    expect(zeitEingabe({ beginn: "08:00", ende: "12:00", pause: "300" })).toHaveProperty("fehler");
  });
});
