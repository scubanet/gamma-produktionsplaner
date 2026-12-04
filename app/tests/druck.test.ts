import { describe, expect, it } from "vitest";
import { druckWarnung } from "../lib/druck";

const basis = { erreichbar: true, letzte_meldung: "2026-12-04T08:00:00Z", meldung: null, offen: 0, in_arbeit: 0, fehler: 0, rechner: "MacBook" };

describe("Warnung zum Etikettendruck", () => {
  it("läuft alles, zeigt sie nichts", () => {
    expect(druckWarnung(basis)).toBeNull();
    expect(druckWarnung(null)).toBeNull();
  });
  it("ohne Lebenszeichen: Zeit, Rechner und wartende Etiketten", () => {
    const w = druckWarnung({ ...basis, erreichbar: false, offen: 3 });
    expect(w?.titel).toBe("Etikettendrucker: Druckdienst läuft nicht");
    expect(w?.text).toContain("04.12., 09:00");
    expect(w?.text).toContain("von MacBook");
    expect(w?.text).toContain("3 Etiketten warten");
  });
  it("nie gemeldet", () => {
    expect(druckWarnung({ ...basis, erreichbar: false, letzte_meldung: null })?.text).toContain("noch nie gemeldet");
  });
  it("Meldung des Druckers und Aufträge mit Fehler", () => {
    expect(druckWarnung({ ...basis, meldung: "Etiketten leer", offen: 2 })?.text).toBe("Etiketten leer · 2 offen");
    expect(druckWarnung({ ...basis, fehler: 1 })?.text).toContain("1 Auftrag ist");
  });
});
