import { describe, expect, it } from "vitest";
import { einzelnLaden, uebernehmen } from "../lib/heute-laden";

function steuerbar() {
  const offen: (() => void)[] = [];
  const aufrufe: string[] = [];
  const holen = (tag: string) => {
    aufrufe.push(tag);
    return new Promise<void>((r) => offen.push(r));
  };
  return { aufrufe, holen, weiter: async () => { offen.shift()?.(); await new Promise((r) => setTimeout(r, 0)); } };
}

describe("einzelnLaden", () => {
  it("startet während eines Abrufs keinen zweiten", async () => {
    const s = steuerbar();
    const einzeln = einzelnLaden();
    const laden = (tag: string, frisch = false) => einzeln(tag, frisch, () => s.holen(tag));
    const a = laden("2026-12-25");
    void laden("2026-12-25");
    void laden("2026-12-25");
    expect(s.aufrufe).toHaveLength(1);
    await s.weiter();
    await a;
    expect(s.aufrufe).toHaveLength(1);
  });

  it("lädt mit «frisch» danach genau einmal nach", async () => {
    const s = steuerbar();
    const einzeln = einzelnLaden();
    const laden = (tag: string, frisch = false) => einzeln(tag, frisch, () => s.holen(tag));
    const a = laden("2026-12-25");
    void laden("2026-12-25", true);
    void laden("2026-12-25", true);
    await s.weiter();
    expect(s.aufrufe).toHaveLength(2);
    await s.weiter();
    await a;
    expect(s.aufrufe).toHaveLength(2);
  });

  it("wartet nicht auf einen anderen Tag und lädt nach einem Fehler wieder", async () => {
    const s = steuerbar();
    const einzeln = einzelnLaden();
    const laden = (tag: string, frisch = false) => einzeln(tag, frisch, () => s.holen(tag));
    void laden("2026-12-24");
    void laden("2026-12-25");
    expect(s.aufrufe).toEqual(["2026-12-24", "2026-12-25"]);
    let n = 0;
    const fehlt = einzelnLaden();
    const kaputt = (tag: string) => fehlt(tag, false, async () => { n++; throw new Error("weg"); });
    await expect(kaputt("x")).rejects.toThrow("weg");
    await expect(kaputt("x")).rejects.toThrow("weg");
    expect(n).toBe(2);
  });
});

describe("uebernehmen", () => {
  const alt = [{ schluessel: "a", status: "erledigt" }, { schluessel: "b", status: "erledigt" }, { schluessel: "c", status: "erledigt" }];
  const neu = [{ schluessel: "a", status: "offen" }, { schluessel: "b", status: "offen" }, { schluessel: "c", status: "offen" }, { schluessel: "d", status: "offen" }];
  it("behält Häkchen, die gerade oder nach dem Start des Abrufs gespeichert wurden", () => {
    const r = uebernehmen(neu, alt, 100, new Set(["a"]), new Map([["b", 150], ["c", 50]]));
    expect(r.map((z) => z.status)).toEqual(["erledigt", "erledigt", "offen", "offen"]);
  });
  it("nimmt ohne alten Stand die geladene Zeile", () => {
    expect(uebernehmen(neu, undefined, 0, new Set(["a"]), new Map())).toEqual(neu);
  });
});
