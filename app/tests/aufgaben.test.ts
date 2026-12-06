import { describe, expect, it } from "vitest";
import { aufgabePruefen, aufteilen, fuerNamePruefen, einteilen, faelligHinweis, zuweisungText, type Aufgabe } from "../lib/aufgaben";

const a = (id: string, faellig_am: string | null, erledigt_am: string | null = null, erstellt_am = "2026-12-01T08:00:00Z"): Aufgabe => ({
  id, text: id, faellig_am, erledigt_am, erstellt_am, geaendert_am: erstellt_am, kuerzel: null, user_id: "u", erstellt_von: "u", fuer_name: null,
});

describe("Persönliche Aufgaben", () => {
  it("prüft Text und Datum", () => {
    expect(aufgabePruefen("  ", "")).toHaveProperty("fehler");
    expect(aufgabePruefen("x".repeat(301), "")).toHaveProperty("fehler");
    expect(aufgabePruefen(" Mit David besprechen ", "")).toEqual({ text: "Mit David besprechen", faellig_am: null });
    expect(aufgabePruefen("A", "2026-12-07")).toEqual({ text: "A", faellig_am: "2026-12-07" });
    expect(aufgabePruefen("A", "7.12.")).toHaveProperty("fehler");
  });

  it("teilt in fällig, später und heute erledigt ein", () => {
    const liste = [
      a("ohne", null),
      a("montag", "2026-12-07"),
      a("ueberfaellig", "2026-12-03"),
      a("spaeter", "2026-12-10"),
      a("heute-erledigt", null, "2026-12-07T09:00:00Z"),
      a("gestern-erledigt", null, "2026-12-04T09:00:00Z"),
    ];
    const e = einteilen(liste, "2026-12-07", "2026-12-07");
    expect(e.faellig.map((x) => x.id)).toEqual(["ueberfaellig", "montag", "ohne"]);
    expect(e.spaeter.map((x) => x.id)).toEqual(["spaeter"]);
    expect(e.erledigt.map((x) => x.id)).toEqual(["heute-erledigt"]);
  });

  it("zeigt am Vortag eine Aufgabe für Montag noch unter später", () => {
    const e = einteilen([a("montag", "2026-12-07")], "2026-12-04", "2026-12-04");
    expect(e.faellig).toEqual([]);
    expect(e.spaeter.map((x) => x.id)).toEqual(["montag"]);
  });

  it("Hinweis zur Fälligkeit ohne Warnung", () => {
    expect(faelligHinweis(a("x", null), "2026-12-07")).toBe("");
    expect(faelligHinweis(a("x", "2026-12-07"), "2026-12-07")).toBe("heute");
    expect(faelligHinweis(a("x", "2026-12-03"), "2026-12-07")).toBe("seit Do 03.12.");
    expect(faelligHinweis(a("x", "2026-12-10"), "2026-12-07")).toBe("bis Do 10.12.");
  });

  it("trennt eigene und an andere vergebene Aufgaben", () => {
    const eigen = a("eigen", null);
    const vonDominik = { ...a("von", null), user_id: "u", erstellt_von: "d" };
    const anYannick = { ...a("an", null), user_id: "y", erstellt_von: "u" };
    const t = aufteilen([eigen, vonDominik, anYannick], "u");
    expect(t.eigene.map((x) => x.id)).toEqual(["eigen", "von"]);
    expect(t.vergeben.map((x) => x.id)).toEqual(["an"]);
    const personen = [{ id: "d", name: "Dominik", ich: false }, { id: "y", name: "Yannick", ich: false }, { id: "u", name: "Ich", ich: true }];
    expect(zuweisungText(eigen, "u", personen)).toBe("");
    expect(zuweisungText(vonDominik, "u", personen)).toBe("von Dominik");
    expect(zuweisungText(anYannick, "u", personen)).toBe("an Yannick");
    expect(zuweisungText({ user_id: "u", erstellt_von: "weg", fuer_name: null }, "u", personen)).toBe("von [Person]");
    expect(zuweisungText({ ...eigen, fuer_name: "David" }, "u", personen)).toBe("für David");
    expect(fuerNamePruefen("  David ")).toEqual({ fuer_name: "David" });
    expect(fuerNamePruefen(" ")).toEqual({ fuer_name: null });
    expect(fuerNamePruefen("x".repeat(81))).toHaveProperty("fehler");
  });
});
