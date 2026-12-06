import { describe, expect, it } from "vitest";
import { naechsterAnlass, rezepteStand, summe, tageBis, wannText, wellenName, type LeitAnlass } from "../lib/leitstand";

const a = (id: string, datum: string | null, datum_bis: string | null = null): LeitAnlass => ({ id, name: id, datum, datum_bis, saison_id: "s" });
const heute = new Date(2026, 10, 15, 9, 0);

describe("Leitstand", () => {
  it("zählt die Tage bis zum Anlass in ganzen Tagen, unabhängig von der Uhrzeit", () => {
    expect(tageBis("2026-12-26", heute)).toBe(41);
    expect(tageBis("2026-11-15", new Date(2026, 10, 15, 23, 30))).toBe(0);
    expect(tageBis("2026-11-14", heute)).toBe(-1);
  });

  it("nächster Anlass: der früheste, der noch nicht vorbei ist", () => {
    const liste = [a("wef", "2027-01-18", "2027-01-22"), a("alt", "2026-10-01"), a("spengler", "2026-12-26", "2026-12-31"), a("ohne", null)];
    expect(naechsterAnlass(liste, heute)?.id).toBe("spengler");
  });

  it("ein laufender Anlass bleibt der nächste bis zum letzten Tag", () => {
    const liste = [a("spengler", "2026-12-26", "2026-12-31"), a("wef", "2027-01-18")];
    expect(naechsterAnlass(liste, new Date(2026, 11, 31, 8, 0))?.id).toBe("spengler");
    expect(naechsterAnlass(liste, new Date(2027, 0, 1, 8, 0))?.id).toBe("wef");
    expect(naechsterAnlass([a("alt", "2026-10-01")], heute)).toBeNull();
  });

  it("sagt, wann der Anlass ist", () => {
    expect(wannText(a("x", "2026-12-26"), heute)).toBe("in 41 Tagen");
    expect(wannText(a("x", "2026-11-16"), heute)).toBe("morgen");
    expect(wannText(a("x", "2026-11-15"), heute)).toBe("heute");
    expect(wannText(a("x", "2026-11-13", "2026-11-17"), heute)).toBe("läuft");
    expect(wannText(a("x", "2026-11-14"), heute)).toBe("vorbei");
    expect(wannText({ ...a("x", "2026-11-14"), status: "durchgefuehrt" }, heute)).toBe("durchgeführt");
  });

  it("ein durchgeführter Anlass ist nicht mehr der nächste", () => {
    const liste = [{ ...a("cup", "2026-11-10", "2026-11-15"), status: "durchgefuehrt" }, a("wef", "2027-01-18")];
    expect(naechsterAnlass(liste, heute)?.id).toBe("wef");
  });

  it("Welle 0 heisst «Ohne Welle»", () => {
    expect(wellenName(0)).toBe("Ohne Welle");
    expect(wellenName(2)).toBe("Welle 2");
  });

  it("summiert Aufgaben und Erledigte", () => {
    expect(summe([{ aufgaben: 172, erledigt: 0 }, { aufgaben: 77, erledigt: 5 }, { aufgaben: null, erledigt: null }])).toEqual({ aufgaben: 249, erledigt: 5 });
  });

  it("nimmt die Rezepte der Saison; ohne Saison oder ohne Zeile 0 von 0", () => {
    const z = [{ saison_id: "s1", rezepte: 180, freigegeben: 10 }, { saison_id: "s2", rezepte: 4, freigegeben: 4 }];
    expect(rezepteStand(z, "s1")).toEqual({ rezepte: 180, freigegeben: 10 });
    expect(rezepteStand(z, "s3")).toEqual({ rezepte: 0, freigegeben: 0 });
    expect(rezepteStand(z, null)).toEqual({ rezepte: 0, freigegeben: 0 });
  });
});

describe("Kleinanlässe im Leitstand", () => {
  it("zeigt kommende Kleinanlässe nach Datum, bis 2 Tage danach", async () => {
    const { kleinanlaesseKommend } = await import("../lib/leitstand");
    const a = (id: string, datum: string | null, produktion = "anlass") => ({ id, name: id, datum, datum_bis: null, saison_id: null, produktion });
    const heute = new Date(2026, 11, 6);
    expect(kleinanlaesseKommend([a("spaeter", "2026-12-20"), a("roffi", "2026-12-05"), a("alt", "2026-12-03"), a("ohne", null), a("cup", "2026-12-26", "wellen")], heute).map((x) => x.id)).toEqual(["roffi", "spaeter", "ohne"]);
  });

  it("blendet durchgeführte und abgerechnete Kleinanlässe aus", async () => {
    const { kleinanlaesseKommend } = await import("../lib/leitstand");
    const a = (id: string, datum: string, status: string) => ({ id, name: id, datum, datum_bis: null, saison_id: null, produktion: "anlass", status });
    const heute = new Date(2026, 11, 6);
    const r = kleinanlaesseKommend([a("roffi", "2026-12-05", "durchgefuehrt"), a("bezahlt", "2026-12-05", "abgerechnet"), a("gestern", "2026-12-05", "bestaetigt"), a("spaeter", "2026-12-20", "bestaetigt")], heute);
    expect(r.map((x) => x.id)).toEqual(["gestern", "spaeter"]);
  });
});

describe("Diese Woche", () => {
  it("nimmt laufende und in 6 Tagen beginnende Anlässe, nach Datum", async () => {
    const { dieseWoche } = await import("../lib/leitstand");
    const a = (id: string, datum: string | null, bis: string | null = null) => ({ id, name: id, datum, datum_bis: bis, saison_id: null });
    const heute = new Date(2026, 11, 5);
    const r = dieseWoche([a("spaeter", "2026-12-12"), a("sonntag", "2026-12-11"), a("laeuft", "2026-12-01", "2026-12-06"), a("vorbei", "2026-12-04"), a("ohne", null)], heute);
    expect(r.map((x) => x.id)).toEqual(["laeuft", "sonntag"]);
    expect(dieseWoche([{ ...a("fertig", "2026-12-05"), status: "durchgefuehrt" }], heute)).toEqual([]);
  });
});
