import { describe, expect, it } from "vitest";
import { grenzeKurz, kontrollePill, stichprobeOffen, transportartLabel, transportEingabe, type Stichprobe } from "../lib/transport";

const leer = { temperatur: "", visum: "DW", fahrzeug: "", ort: "", massnahme: "", bemerkung: "" };
const gekuehlt = { grenze_min: null, grenze_max: 5 };

describe("Transport: Eingabe", () => {
  it("nimmt beim Verladen das Fahrzeug, bei der Ankunft den Ort", () => {
    expect(transportEingabe("K-ABCDEF", "verladen", gekuehlt, { ...leer, temperatur: "3,5", fahrzeug: " ZG 123 ", ort: "Davos" })).toEqual({
      p_kiste: "K-ABCDEF", p_stufe: "verladen", p_temperatur: 3.5, p_visum: "DW", p_fahrzeug: "ZG 123",
    });
    expect(transportEingabe("K-ABCDEF", "angekommen", gekuehlt, { ...leer, temperatur: "4", fahrzeug: "ZG 123", ort: " Davos " })).toEqual({
      p_kiste: "K-ABCDEF", p_stufe: "angekommen", p_temperatur: 4, p_visum: "DW", p_ort: "Davos",
    });
  });
  it("verlangt bei Abweichung eine Massnahme", () => {
    expect(transportEingabe("K-ABCDEF", "angekommen", gekuehlt, { ...leer, temperatur: "7.1" })).toEqual({ fehler: expect.stringContaining("Massnahme") });
    expect(transportEingabe("K-ABCDEF", "angekommen", gekuehlt, { ...leer, temperatur: "7.1", massnahme: "sofort gekühlt" })).toMatchObject({ p_massnahme: "sofort gekühlt" });
    expect(transportEingabe("K-ABCDEF", "verladen", { grenze_min: null, grenze_max: -18 }, { ...leer, temperatur: "-15" })).toEqual({ fehler: expect.stringContaining("höchstens −18.0 °C") });
  });
  it("misst ohne Grenze, wenn die Transportart fehlt", () => {
    expect(transportEingabe("K-ABCDEF", "verladen", null, { ...leer, temperatur: "12" })).toMatchObject({ p_temperatur: 12 });
  });
  it("prüft Temperatur und Visum", () => {
    expect("fehler" in transportEingabe("K-ABCDEF", "verladen", gekuehlt, { ...leer, temperatur: "abc" })).toBe(true);
    expect("fehler" in transportEingabe("K-ABCDEF", "verladen", gekuehlt, { ...leer, temperatur: "2", visum: "" })).toBe(true);
  });
});

describe("Transport: Texte", () => {
  it("beschreibt Grenze und Transportart", () => {
    expect([grenzeKurz(gekuehlt), grenzeKurz({ grenze_min: 0, grenze_max: 5 }), grenzeKurz(null)]).toEqual(["höchstens +5.0 °C", "0.0 bis +5.0 °C", "ohne Grenze"]);
    expect([transportartLabel("tiefgekühlt"), transportartLabel(null)]).toEqual(["Tiefgekühlt", "[Transportart]"]);
  });
  it("nennt offene Stichproben der Stufe", () => {
    const z = (p: Partial<Stichprobe>): Stichprobe => ({ service_id: "s", stufe: "verladen", transportart: "gekühlt", kisten_gescannt: 3, kisten_gemessen: 0, soll_annahme: 1, status: "offen", ...p });
    expect(stichprobeOffen([z({}), z({ transportart: "tiefgekühlt" }), z({ stufe: "angekommen" })], "verladen")).toBe("Temperatur gekühlt, tiefgekühlt offen");
    expect(stichprobeOffen([z({ status: "ok", kisten_gemessen: 1 })], "verladen")).toBe("");
  });
  it("zeigt den Stand einer Zeile F 5.4", () => {
    expect(kontrollePill({ status: "abweichung", abfahrt_id: "a", ankunft_id: "b", grenze_max: 5 }).text).toBe("Abweichung");
    expect(kontrollePill({ status: "offen", abfahrt_id: "a", ankunft_id: null, grenze_max: 5 }).text).toBe("Ankunft offen");
    expect(kontrollePill({ status: "offen", abfahrt_id: null, ankunft_id: "b", grenze_max: 5 }).text).toBe("Abfahrt fehlt");
    expect(kontrollePill({ status: "ok", abfahrt_id: "a", ankunft_id: "b", grenze_max: 5 }).status).toBe("ok");
  });
});
