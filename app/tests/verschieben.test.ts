import { describe, expect, it } from "vitest";
import { verschiebbar, verschiebenAnsLager, verschiebenHerkunft, verschiebenHinweise, verschiebenPlan } from "../lib/verschieben";
import type { TagesZeile } from "../lib/tagesliste";

const z = (p: Partial<TagesZeile>): TagesZeile =>
  ({
    schluessel: "produktion|s1|k1|1", bereich: "produktion", sortierung: 1, titel: "Kartoffelgratin", detail: "38 kg · Spengler Cup, Welle 1",
    zustaendig: null, rolle: null, aktiv_min: null, faellig_am: "2026-12-16", status: "offen", erledigt_am: null, abhaken: "produktion",
    saison_id: "s1", anlass_id: null, komponente_id: "k1", welle_nr: 1, link: "/kueche/", herleitung: null, termin_id: null, einheit: "kg", ...p,
  }) as TagesZeile;

const HEUTE = "2026-12-16";
// Die erzeugten Typen kennen kein null in den Rückgabespalten; die Datenbank liefert es trotzdem.
const N = null as never;

describe("Produktion verschieben", () => {
  it("nur offene Produktion lässt sich verschieben", () => {
    expect(verschiebbar(z({}))).toBe(true);
    expect(verschiebbar(z({ status: "erledigt", erledigt_am: "2026-12-16T08:00:00Z" }))).toBe(false);
    expect(verschiebbar(z({ abhaken: "tagesaufgabe", schluessel: "routine|r1" }))).toBe(false);
    expect(verschiebbar(z({ abhaken: "produktion_anlass", saison_id: N, welle_nr: N, anlass_id: "a1" }))).toBe(true);
    expect(verschiebbar(z({ abhaken: "termin", termin_id: "t1" }))).toBe(true);
    expect(verschiebbar(z({ abhaken: "lagerproduktion", schluessel: "lagerproduktion|l1", saison_id: N, welle_nr: N }))).toBe(true);
  });

  it("Zeile der Welle wird Termin ohne Menge mit Vermerk", () => {
    expect(verschiebenPlan(z({}), "2026-12-18", HEUTE)).toEqual({
      art: "neuer_termin",
      zeile: { komponente_id: "k1", saison_id: "s1", welle_nr: 1, tag: "2026-12-18", menge: null, einheit: null, bemerkung: "verschoben vom 16.12.2026" },
    });
  });

  it("Zeile eines Anlasses wird Termin des Anlasses", () => {
    const p = verschiebenPlan(z({ abhaken: "produktion_anlass", saison_id: N, welle_nr: N, anlass_id: "a1" }), "2026-12-17", HEUTE);
    expect(p).toMatchObject({ art: "neuer_termin", zeile: { anlass_id: "a1", tag: "2026-12-17", menge: null } });
    expect(p).not.toHaveProperty("zeile.saison_id");
  });

  it("Termin und Lagerproduktion bekommen einen neuen Tag", () => {
    expect(verschiebenPlan(z({ abhaken: "termin", termin_id: "t1" }), "2026-12-17", HEUTE)).toEqual({ art: "termin", id: "t1", tag: "2026-12-17" });
    expect(verschiebenPlan(z({ abhaken: "lagerproduktion", schluessel: "lagerproduktion|l1" }), "2026-12-17", HEUTE)).toEqual({ art: "lagerproduktion", id: "l1", tag: "2026-12-17" });
  });

  it("sperrt Vergangenheit und gleichen Tag", () => {
    expect(verschiebenPlan(z({}), "2026-12-15", HEUTE)).toHaveProperty("fehler");
    expect(verschiebenPlan(z({}), "2026-12-16", HEUTE)).toHaveProperty("fehler");
    expect(verschiebenPlan(z({}), "", HEUTE)).toHaveProperty("fehler");
    // Überfällige Zeile von gestern darf auf heute.
    expect(verschiebenPlan(z({ faellig_am: "2026-12-15", status: "ueberfaellig" }), "2026-12-16", HEUTE)).toHaveProperty("art", "neuer_termin");
  });

  it("Hinweise sperren nichts", () => {
    expect(verschiebenHinweise("2026-12-19", null)).toEqual(["Am Wochenende wird nicht produziert."]);
    expect(verschiebenHinweise("2026-12-18", "2026-12-17")[0]).toContain("schon am 17.12.2026");
    expect(verschiebenHinweise("2026-12-17", "2026-12-17")[0]).toContain("Anlasstag");
    expect(verschiebenHinweise("2026-12-17", "2026-12-20")).toEqual([]);
  });

  it("eine Zeile geht mit der fehlenden Menge ans Lager", () => {
    expect(verschiebenHerkunft(z({}))).toEqual({ art: "welle", saisonId: "s1", welle: 1 });
    expect(verschiebenHerkunft(z({ abhaken: "termin", termin_id: "t1" }))).toBeNull();
    const p = verschiebenPlan(z({}), "2026-12-18", HEUTE);
    if (!("art" in p) || p.art !== "neuer_termin") throw new Error("neuer_termin erwartet");
    const v = { menge: 24, menge_fehlt: 24, einheit: "kg", deckung: null, eingeplant_am: null, eigener_termin: false, herleitung: null };
    expect(verschiebenAnsLager(p.zeile, "Finn", v)).toEqual({ komponente_id: "k1", menge: 24, einheit: "kg", tag: "2026-12-18", bemerkung: "verschoben vom 16.12.2026", zustaendig: "Finn" });
    expect(verschiebenAnsLager(p.zeile, null, { ...v, menge: 0 })).toBe("gedeckt");
    // Nicht rechenbar oder schon ein alter Termin auf der Zeile: Termin wie bisher.
    expect(verschiebenAnsLager(p.zeile, null, null)).toBeNull();
    expect(verschiebenAnsLager(p.zeile, null, { ...v, eigener_termin: true })).toBeNull();
  });
});
