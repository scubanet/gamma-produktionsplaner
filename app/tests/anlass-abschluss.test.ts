import { describe, expect, it } from "vitest";
import { FILTER, imFilter } from "../lib/anlass";
import { abschliessbar, abschlussServices, abschlussTitel, auswahlAus, auswahlZusatz, begriff, durch, fuerAlleKisten, serviceFuerAnlass, startService, type AuswahlZeile, type Kiste } from "../lib/packliste";

const zeile = (id: string, datum: string | null, vorbei: boolean, grund = "offen", status = "bestaetigt"): AuswahlZeile => ({
  id, name: "Apéro", datum, reihenfolge: 1, anlass_id: "a", anlass: "Leidessen Roffi", anlass_status: status,
  sicherheitskontrolle: null, anlass_ende: datum, kisten_offen: 0, abgeschlossen_am: null, vorbei, grund, produktion: "anlass",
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

describe("Abschliessen auf der Packliste (26.12.2026)", () => {
  const [tag1, tag2, fremd] = auswahlAus([
    { ...zeile("s1", "2026-12-26", false), anlass_ende: "2026-12-27" },
    { ...zeile("s2", "2026-12-27", false), anlass_ende: "2026-12-27" },
    { ...zeile("x", "2026-12-26", false), anlass_id: "b" },
  ]);
  const [spiel] = auswahlAus([{ ...zeile("sc", "2026-12-26", false), anlass_ende: "2026-12-31", produktion: "wellen" }]);
  it("ein Anlass geht ab seinem letzten Tag, ein Spiel ab dem Spieltag", () => {
    expect([abschliessbar(tag1, "2026-12-26"), abschliessbar(tag1, "2026-12-27")]).toEqual([false, true]);
    expect([abschliessbar(spiel, "2026-12-25"), abschliessbar(spiel, "2026-12-26")]).toEqual([false, true]);
    expect([durch(tag1, "2026-12-27"), durch(tag1, "2026-12-28"), durch(spiel, "2026-12-27")]).toEqual([false, true, true]);
  });
  it("umfasst alle Services des Anlasses, beim Spengler Cup nur das Spiel", () => {
    expect(abschlussServices([tag1, tag2, fremd], tag1).map((s) => s.id)).toEqual(["s1", "s2"]);
    expect(abschlussServices([spiel, tag1], spiel).map((s) => s.id)).toEqual(["sc"]);
  });
  it("setzt einen Entscheid für alle Kisten, «zurück ins Lager» nur wo erlaubt", () => {
    const kisten = [{ code: "K-A", zustand: "offen" }, { code: "K-B", zustand: "verladen" }] as Kiste[];
    expect(fuerAlleKisten(kisten, "verbraucht", {})).toEqual({ "K-A": "verbraucht", "K-B": "verbraucht" });
    expect(fuerAlleKisten(kisten, "lager", { "K-B": "entsorgt" })).toEqual({ "K-A": "lager", "K-B": "entsorgt" });
  });
});
