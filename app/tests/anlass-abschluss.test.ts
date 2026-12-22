import { describe, expect, it } from "vitest";
import { FILTER, imFilter } from "../lib/anlass";
import { abschlussTitel, auswahlAus, auswahlZusatz, begriff, serviceFuerAnlass, startService, type AuswahlZeile } from "../lib/packliste";

const zeile = (id: string, datum: string | null, vorbei: boolean, grund = "offen", status = "bestaetigt"): AuswahlZeile => ({
  id, name: "Apéro", datum, reihenfolge: 1, anlass_id: "a", anlass: "Leidessen Roffi", anlass_status: status,
  sicherheitskontrolle: null, anlass_ende: datum, kisten_offen: 0, vorbei, grund, produktion: "anlass",
});

describe("Auswahl der Services (service_auswahl)", () => {
  it("startet beim nächsten Service, der nicht vorbei ist", () => {
    const liste = auswahlAus([zeile("alt", "2026-12-05", true, "1 Kiste nicht abgeschlossen", "durchgefuehrt"), zeile("neu", "2026-12-07", false)]);
    expect(startService(liste)).toBe("neu");
  });
  it("nimmt den letzten, wenn alle vorbei sind, und leer ohne Services", () => {
    expect(startService(auswahlAus([zeile("a", "2026-12-01", true), zeile("b", "2026-12-02", true)]))).toBe("b");
    expect(startService([])).toBe("");
  });
  it("zeigt den Grund nur bei Services, die vorbei sind", () => {
    const [alt, neu] = auswahlAus([zeile("alt", "2026-12-05", true, "Rückschub bis 12.12.", "durchgefuehrt"), zeile("neu", "2026-12-07", false)]);
    expect(auswahlZusatz(alt)).toBe("Rückschub bis 12.12.");
    expect(auswahlZusatz(neu)).toBeNull();
    expect(alt.anlass).toEqual({ name: "Leidessen Roffi", status: "durchgefuehrt", sicherheitskontrolle: false });
  });
  it("findet zum Abschliessen den vergangenen Service mit offenen Kisten", () => {
    const liste = auswahlAus([zeile("s1", "2026-12-26", true), { ...zeile("s2", "2026-12-27", true), kisten_offen: 2 }, zeile("s3", "2026-12-28", false)]);
    expect(serviceFuerAnlass(liste, "a")).toBe("s2");
    expect(serviceFuerAnlass(liste, "b")).toBeNull();
    expect(serviceFuerAnlass(liste, null)).toBeNull();
    expect(liste.map(auswahlZusatz)).toEqual([null, "2 Kisten nicht abgeschlossen", null]);
  });
  it("lässt Zeilen ohne id weg und setzt Platzhalter", () => {
    const [z] = auswahlAus([{ ...zeile("x", null, false), name: null, anlass: null }, { ...zeile("y", null, false), id: null }]);
    expect(z).toMatchObject({ id: "x", name: "[Service]", anlass: { name: "[Anlass]" } });
    expect(auswahlAus([{ ...zeile("y", null, false), id: null }])).toEqual([]);
  });
});

describe("Filter der Anlassliste", () => {
  it("zeigt standardmässig nur offene Anlässe", () => {
    expect(FILTER[0].value).toBe("");
    expect(imFilter("bestaetigt", "")).toBe(true);
    expect(imFilter("option", "")).toBe(true);
    expect(imFilter("durchgefuehrt", "")).toBe(false);
  });
  it("Archiv zeigt durchgeführte und abgerechnete, Alle zeigt alles", () => {
    expect(imFilter("durchgefuehrt", "archiv")).toBe(true);
    expect(imFilter("abgerechnet", "archiv")).toBe(true);
    expect(imFilter("bestaetigt", "archiv")).toBe(false);
    expect(imFilter("abgerechnet", "alle")).toBe(true);
    expect(imFilter("option", "bestaetigt")).toBe(false);
    expect(imFilter("bestaetigt", "unbekannt")).toBe(true);
  });
});

describe("Begriff: «Spiel» nur beim Spengler Cup", () => {
  it("nennt den Service eines Kleinanlasses «Anlass»", () => {
    const [s] = auswahlAus([zeile("roffi", "2026-12-05", false)]);
    expect(begriff(s).wort).toBe("Anlass");
    expect(`${begriff(s).wort} abschliessen`).toBe("Anlass abschliessen");
    expect(begriff(s).zuDiesem).toBe("zu diesem Anlass");
    expect(abschlussTitel(s)).toBe("Leidessen Roffi");
  });
  it("nennt den Service einer Saison mit Wellen «Spiel»", () => {
    const [s] = auswahlAus([{ ...zeile("sc", "2026-12-26", false), anlass: "Spengler Cup", name: "Spiel 1", produktion: "wellen" }]);
    expect(begriff(s).wort).toBe("Spiel");
    expect(begriff(s).dieses).toBe("dieses Spiels");
    expect(abschlussTitel(s)).toBe("Spiel 1");
  });
  it("sagt ohne gewählten Service «Anlass»", () => {
    expect(begriff(null).wort).toBe("Anlass");
  });
});
