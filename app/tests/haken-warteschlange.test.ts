import { describe, expect, it } from "vitest";
import { einreihen, istVerbindungsfehler, ueberlagern, type WartendesHaekchen } from "../lib/haken-warteschlange";

const h = (schluessel: string, an: boolean, tag = "2026-12-07"): WartendesHaekchen<null> => ({ schluessel, tag, an, zeit: "2026-12-07T08:00:00Z", zeile: null });

describe("Häkchen ohne Netz", () => {
  it("pro Zeile und Tag gilt das letzte Antippen", () => {
    const l = einreihen(einreihen([h("a", true)], h("b", true)), h("a", false));
    expect(l.map((x) => [x.schluessel, x.an])).toEqual([["b", true], ["a", false]]);
    expect(einreihen([h("a", true)], h("a", true, "2026-12-08"))).toHaveLength(2);
  });
  it("überlagert geladene Zeilen nur für denselben Tag", () => {
    const zeilen = [{ schluessel: "a", status: "offen" }, { schluessel: "b", status: "erledigt" }];
    expect(ueberlagern(zeilen, "2026-12-07", [h("a", true), h("b", false)]).map((z) => z.status)).toEqual(["erledigt", "offen"]);
    expect(ueberlagern(zeilen, "2026-12-08", [h("a", true)]).map((z) => z.status)).toEqual(["offen", "erledigt"]);
  });
  it("erkennt die Meldung ohne Verbindung", () => {
    expect(istVerbindungsfehler("Keine Verbindung zum Server. Bitte Netz prüfen und nochmals versuchen.")).toBe(true);
    expect(istVerbindungsfehler("Dafür fehlt die Berechtigung")).toBe(false);
    expect(istVerbindungsfehler(null)).toBe(false);
  });
});
