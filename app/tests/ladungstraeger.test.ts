import { describe, expect, it } from "vitest";
import { etikettStand, gewichtTraeger, istGemischt, istTraeger, kannMischenWaehlen, kisteTitel, ladeGruppen, ladeInhalt, naechsterMontag, offenKurz, plusTage, type Lade, type Position } from "../lib/packliste";
import { beutelVorpruefen, kisteVorpruefen, kistenOffen, type OffenerScan, type Vorrat } from "../lib/scan-offline";

const lade = (x: Partial<Lade>): Lade => ({
  abgehakt: null, anlass: "Spengler Cup", anlass_id: "a", standort: null, standort_id: null, auf_traeger_code: null, auf_traeger_titel: null, beipack_zu_code: null, beipack_zu_titel: null,
  beutel: 0, brutto_kg: null, code: null, datum: "2026-12-26", eingerollt_am: null, fruehestes_datum: null, gebinde: null, gebinde_art: "ifco", herleitung: null,
  kiste_id: null, kisten_auf: null, kontrolliert_am: null, ladung_kg: null, lagerung: null, laufnummer: 1, menge_text: null, netto_kg: null, ort: "Davos",
  produkt: null, produkt_code: null, reihenfolge: 1, service: "Spiel 1", service_id: "s1", sicherheitskontrolle: false, tara_kg: null, titel: null,
  traeger: false, transportart: null, zustand: "offen", ...x,
});

describe("Ladungsträger: Titel und Art", () => {
  it("benennt Rollwagen und Paletten", () => {
    expect(kisteTitel({ laufnummer: 1, gebinde_art: "rollwagen" })).toBe("Rollwagen 1");
    expect(kisteTitel({ laufnummer: 2, kisten_im_spiel: 3, gebinde_art: "palette" })).toBe("Palette 2 von 3");
    expect(kisteTitel({ laufnummer: 4, gebinde_art: "ifco" })).toBe("Kiste 4");
  });
  it("erkennt Ladungsträger und gemischte Gebinde", () => {
    expect(istTraeger({ gebinde_art: "palette" })).toBe(true);
    expect(istTraeger({ gebinde_art: "kuehlbox" })).toBe(false);
    expect(istGemischt({ gebinde_art: "rollwagen" })).toBe(true);
    expect(istGemischt({ gebinde_art: "ifco", beipack_zu_code: "K-AAAAAA" })).toBe(true);
    expect(istGemischt({ gebinde_art: "ifco" })).toBe(false);
    expect(istGemischt({ gebinde_art: "ifco", gemischt: true })).toBe(true);
  });
  it("lässt nur bei einer offenen IFCO-Kiste ohne Beipack-Bezug zwischen sortenrein und gemischt wählen", () => {
    expect(kannMischenWaehlen({ gebinde_art: "ifco", zustand: "offen" })).toBe(true);
    expect(kannMischenWaehlen({ gebinde_art: "ifco", zustand: "verladen" })).toBe(false);
    expect(kannMischenWaehlen({ gebinde_art: "ifco", zustand: "offen", beipack_zu_code: "K-AAAAAA" })).toBe(false);
    expect(kannMischenWaehlen({ gebinde_art: "kuehlbox", zustand: "offen" })).toBe(false);
    expect(kannMischenWaehlen({ gebinde_art: "rollwagen", zustand: "offen", traeger: true })).toBe(false);
  });
});

describe("Gesamtgewicht", () => {
  it("zeigt gesamt, Ladung ohne Tara oder den Platzhalter", () => {
    expect(gewichtTraeger({ brutto_kg: 412.5, ladung_kg: 380, tara_kg: 32.5 })).toMatch(/^412[.,]50? kg gesamt$/);
    expect(gewichtTraeger({ brutto_kg: null, ladung_kg: 84.2, tara_kg: null })).toMatch(/kg Ladung \+ Tara \[Gewicht\]$/);
    expect(gewichtTraeger({ brutto_kg: null, ladung_kg: null, tara_kg: null })).toBe("[Gewicht]");
  });
});

describe("Ladeliste gruppieren", () => {
  const liste = [
    lade({ code: "K-PAL001", traeger: true, gebinde_art: "palette", laufnummer: 1, kisten_auf: 2 }),
    lade({ code: "K-ROL001", traeger: true, gebinde_art: "rollwagen", laufnummer: 1, kisten_auf: 1 }),
    lade({ code: "K-KIS002", laufnummer: 2, auf_traeger_code: "K-PAL001", produkt: "Gulasch" }),
    lade({ code: "K-KIS001", laufnummer: 1, auf_traeger_code: "K-PAL001", produkt: "Risotto" }),
    lade({ code: "K-KUE003", laufnummer: 3, gebinde_art: "kuehlbox", auf_traeger_code: "K-ROL001" }),
    lade({ code: "K-BEI004", laufnummer: 4, beipack_zu_code: "K-KUE003", auf_traeger_code: "K-ROL001", abgehakt: "Brot" }),
    lade({ code: "K-LOS005", laufnummer: 5 }),
  ];
  it("Rollwagen zuerst, dann Paletten, dann lose; Beipack unter seiner Kiste", () => {
    const g = ladeGruppen(liste);
    expect(g.map((x) => x.traeger?.code ?? "lose")).toEqual(["K-ROL001", "K-PAL001", "lose"]);
    expect(g[0].kisten.map((k) => k.code)).toEqual(["K-KUE003", "K-BEI004"]);
    expect(g[1].kisten.map((k) => k.code)).toEqual(["K-KIS001", "K-KIS002"]);
    expect(g[2].kisten.map((k) => k.code)).toEqual(["K-LOS005"]);
  });
  it("beschreibt den Inhalt", () => {
    expect(ladeInhalt(liste[0])).toBe("2 Kisten");
    expect(ladeInhalt(lade({ traeger: true, kisten_auf: 1, beutel: 3 }))).toBe("1 Kiste · 3 Beutel direkt");
    expect(ladeInhalt(liste[5])).toBe("Brot");
    expect(ladeInhalt(lade({}))).toBe("leer");
  });
});

describe("Noch offen beim Scannen", () => {
  const p = (name: string, erledigt: boolean, zaehlt = true) => ({ name, erledigt, zaehlt }) as unknown as Position;
  it("listet offene Positionen kurz", () => {
    expect(offenKurz([p("Risotto", false), p("Brot", true), p("Salat", false)])).toBe("Noch offen (2): Risotto, Salat");
    expect(offenKurz([p("A", false), p("B", false), p("C", false)], 2)).toBe("Noch offen (3): A, B …");
    expect(offenKurz([p("A", true)])).toBe("Alles gepackt.");
    expect(offenKurz([])).toBe("");
    expect(offenKurz([p("Nicht zählend", false, false)])).toBe("Alles gepackt.");
  });
});

describe("Rollwagen der Woche", () => {
  it("nächster Montag und plus Tage", () => {
    expect(naechsterMontag(new Date(2026, 11, 4))).toBe("2026-12-07"); // Freitag
    expect(naechsterMontag(new Date(2026, 11, 6))).toBe("2026-12-07"); // Sonntag
    expect(naechsterMontag(new Date(2026, 11, 7))).toBe("2026-12-14"); // Montag
    expect(plusTage("2026-12-28", 6)).toBe("2027-01-03");
  });
  it("Stand des Etiketts", () => {
    expect(etikettStand({ code: null, druck_status: null }).text).toBe("noch kein Rollwagen");
    expect(etikettStand({ code: "K-A", druck_status: "gedruckt" }).pill).toBe("ok");
    expect(etikettStand({ code: "K-A", druck_status: "fehler", druck_fehler: "Papier" }).text).toBe("Druckfehler: Papier");
    expect(etikettStand({ code: "K-A", druck_status: "offen" }).pill).toBe("info");
    expect(etikettStand({ code: "K-A", druck_status: "zu_drucken" }).text).toBe("zu drucken (Liste auf Heute)");
  });
});

describe("Scannen ohne Netz: Rollwagen, Palette, Kontrolle", () => {
  const vorrat: Vorrat = {
    kisten: [
      { code: "K-ROL001", laufnummer: 1, zustand: "offen", produkt_id: null, produkt: null, beutel: 0, gebinde_art: "rollwagen", traeger: true },
      { code: "K-PAL001", laufnummer: 1, zustand: "offen", produkt_id: null, produkt: null, beutel: 0, gebinde_art: "palette", traeger: true },
      { code: "K-KIS001", laufnummer: 1, zustand: "offen", produkt_id: "speck", produkt: "Speck", beutel: 1, auf_traeger: "K-ROL001" },
      { code: "K-KIS002", laufnummer: 2, zustand: "offen", produkt_id: "jus", produkt: "Jus", beutel: 1, auf_traeger: "K-ROL001", kontrolliert: true },
    ],
    soll: ["speck", "jus"],
    beutel: [{ seriennummer: "JUSJUS22", zustand: "im_lager", kiste: null, produkt_id: "jus", produkt: "Jus" }],
  };
  const kis = (code: string, stufe: "verladen" | "kontrolle"): OffenerScan => ({ id: code + stufe, art: "kiste", code, stufe, service: "s1", zeitpunkt: "2026-12-24T08:00:00Z" });
  it("Rollwagen verladen nimmt die Kisten darauf mit", () => {
    const v = kisteVorpruefen(vorrat, [], "K-ROL001", "verladen");
    expect(v.buchen).toBe(true);
    expect(v.meldung).toMatch(/^Rollwagen 1 verladen mit 2 Kisten\./);
    expect(kistenOffen(vorrat, [kis("K-ROL001", "verladen")], "verladen").map((k) => k.code)).toEqual(["K-PAL001"]);
  });
  it("Rollwagen nimmt gemischte Beutel, Palette keine", () => {
    expect(beutelVorpruefen(vorrat, [], "JUSJUS22", "K-ROL001").buchen).toBe(true);
    expect(beutelVorpruefen(vorrat, [], "JUSJUS22", "K-PAL001").ergebnis).toBe("palette");
  });
  it("Kontrolle: nur Kisten, jede einmal", () => {
    expect(kisteVorpruefen(vorrat, [], "K-ROL001", "kontrolle").ergebnis).toBe("traeger_kontrolle");
    expect(kisteVorpruefen(vorrat, [], "K-KIS002", "kontrolle").ergebnis).toBe("schon_gescannt");
    expect(kisteVorpruefen(vorrat, [], "K-KIS001", "kontrolle").meldung).toMatch(/^Kiste 1 kontrolliert\./);
    expect(kistenOffen(vorrat, [], "kontrolle").map((k) => k.code)).toEqual(["K-KIS001"]);
    expect(kistenOffen(vorrat, [kis("K-KIS001", "kontrolle")], "kontrolle")).toEqual([]);
  });
});
