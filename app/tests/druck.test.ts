import { describe, expect, it } from "vitest";
import { druckWarnung, gedrucktText, zuDruckenSortiert, type ZuDruckenZeile } from "../lib/druck";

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

describe("Liste «Zu drucken»", () => {
  const z = (titel: string, datum: string | null, reihenfolge: number, gebinde_art: string, laufnummer: number): ZuDruckenZeile =>
    ({ druckauftrag_id: titel, titel, code: null, inhalt: null, anlass: "Spengler Cup", service: `Spiel ${reihenfolge}`, datum, reihenfolge, gebinde_art, laufnummer });
  it("nach Tag und Service, Rollwagen vor den Kisten", () => {
    const liste = [z("D", null, 9, "ifco", 1), z("C2", "2026-12-26", 1, "ifco", 10), z("C1", "2026-12-26", 1, "kuehlbox", 2), z("C", "2026-12-27", 3, "rollwagen", 1), z("A", "2026-12-26", 1, "rollwagen", 1)];
    expect(zuDruckenSortiert(liste).map((x) => x.titel)).toEqual(["A", "C1", "C2", "C", "D"]);
  });
  it("Meldung nach dem Drucken", () => {
    expect(gedrucktText(0)).toContain("Schon gedruckt");
    expect(gedrucktText(1)).toBe("1 Etikett geht an den Drucker.");
    expect(gedrucktText(7)).toBe("7 Etiketten gehen an den Drucker.");
  });
});
