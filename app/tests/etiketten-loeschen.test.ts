import { describe, expect, it } from "vitest";
import { etikettenText, kurzText, loeschErgebnis, proProdukt, vormerken, type Vorgemerkt } from "../lib/etiketten-loeschen";

const beutel = (p: Partial<Parameters<typeof vormerken>[2] & object> = {}) => ({
  seriennummer: "82GCKZR7", zustand: "im_lager", produkt: "Orecchiette", produkt_code: "P0048", menge: 1, einheit: "kg", verbrauchen_bis: "2027-05-10", entsorgt_grund: null, ...p,
});
const v = (p: Partial<Vorgemerkt> = {}): Vorgemerkt => ({ seriennummer: "82GCKZR7", produkt: "Orecchiette", produkt_code: "P0048", menge: 1, einheit: "kg", verbrauchen_bis: "2027-05-10", ...p });

describe("Etiketten löschen: vormerken", () => {
  it("merkt einen Beutel im Lager vor und zählt mit", () => {
    const eins = vormerken([], "82gckzr7 ", beutel());
    expect(eins.liste).toEqual([v()]);
    expect(eins.antwort).toEqual({ ergebnis: "vorgemerkt", farbe: "gruen", meldung: "Orecchiette · 1.00 kg vorgemerkt. 1 Etikett zum Löschen." });
    const zwei = vormerken(eins.liste, "Z5ZWFX8R", beutel({ seriennummer: "Z5ZWFX8R" }));
    expect(zwei.liste.map((x) => x.seriennummer)).toEqual(["82GCKZR7", "Z5ZWFX8R"]);
    expect(zwei.antwort.meldung).toBe("Orecchiette · 1.00 kg vorgemerkt. 2 Etiketten zum Löschen.");
  });
  it("merkt denselben Beutel nur einmal vor", () => {
    const r = vormerken([v()], "82GCKZR7", beutel());
    expect(r.liste).toEqual([v()]);
    expect(r.antwort).toEqual({ ergebnis: "schon_vorgemerkt", farbe: "gelb", meldung: "Beutel 82GCKZR7 ist schon vorgemerkt." });
  });
  it("lehnt ab, was nicht im Lager liegt", () => {
    expect(vormerken([], "AAAAAAAA", null).antwort).toEqual({ ergebnis: "unbekannt", farbe: "rot", meldung: "Beutel AAAAAAAA gibt es nicht." });
    expect(vormerken([], "82GCKZR7", beutel({ zustand: "in_kiste" })).antwort).toEqual({ ergebnis: "in_kiste", farbe: "rot", meldung: "Beutel 82GCKZR7 liegt in einer Kiste: zuerst auspacken." });
    expect(vormerken([], "82GCKZR7", beutel({ zustand: "verbraucht" })).antwort).toEqual({ ergebnis: "nicht_im_lager", farbe: "rot", meldung: "Beutel 82GCKZR7 ist nicht im Lager (Zustand: verbraucht)." });
    expect(vormerken([], "82GCKZR7", beutel({ zustand: "entsorgt", entsorgt_grund: "nicht produziert" })).antwort).toEqual({ ergebnis: "schon_ausgebucht", farbe: "gelb", meldung: "Beutel 82GCKZR7 ist schon ausgebucht (nicht produziert)." });
    for (const zustand of ["in_kiste", "verbraucht", "entsorgt"]) expect(vormerken([], "82GCKZR7", beutel({ zustand })).liste).toEqual([]);
  });
  it("setzt Platzhalter, wo Angaben fehlen", () => {
    const r = vormerken([], "82GCKZR7", beutel({ produkt: null, produkt_code: null, menge: null }));
    expect(r.liste[0]).toMatchObject({ produkt: "[Produkt]", produkt_code: "", menge: null });
    expect(r.antwort.meldung).toBe("[Produkt] · [Menge] vorgemerkt. 1 Etikett zum Löschen.");
  });
});

describe("Etiketten löschen: Liste und Ergebnis", () => {
  const liste = [v(), v({ seriennummer: "Z5ZWFX8R" }), v({ seriennummer: "6UD5MEXV", produkt: "Bratensauce", produkt_code: "P0101", menge: 2.5, einheit: "l" })];
  it("zählt Einzahl und Mehrzahl", () => {
    expect([etikettenText(0), etikettenText(1), etikettenText(50)]).toEqual(["0 Etiketten", "1 Etikett", "50 Etiketten"]);
  });
  it("fasst pro Produkt und Einheit zusammen", () => {
    expect(proProdukt(liste).map((p) => [p.produkt, p.produkt_code, p.beutel, p.menge])).toEqual([["Bratensauce", "P0101", 1, "2.50 l"], ["Orecchiette", "P0048", 2, "2.00 kg"]]);
    expect(kurzText(liste)).toBe("Bratensauce 1, Orecchiette 2");
  });
  it("leert die Liste, wenn alles gebucht ist", () => {
    expect(loeschErgebnis(liste, new Map())).toEqual({ liste: [], antwort: { ergebnis: "geloescht", farbe: "gruen", meldung: "3 Etiketten gelöscht (nicht produziert). Etiketten wegwerfen." } });
  });
  it("lässt abgelehnte Beutel mit der Meldung der Datenbank stehen", () => {
    const teil = loeschErgebnis(liste, new Map([["Z5ZWFX8R", "Der Beutel ist nicht im Lager (Zustand: in kiste)."]]));
    expect(teil.liste).toEqual([v({ seriennummer: "Z5ZWFX8R", fehler: "Der Beutel ist nicht im Lager (Zustand: in kiste)." })]);
    expect(teil.antwort).toEqual({ ergebnis: "teilweise", farbe: "gelb", meldung: "2 Etiketten gelöscht, 1 nicht: Der Beutel ist nicht im Lager (Zustand: in kiste)." });
    const nichts = loeschErgebnis([v()], new Map([["82GCKZR7", "Keine Verbindung: nicht ausgebucht."]]));
    expect(nichts.liste).toHaveLength(1);
    expect(nichts.antwort).toEqual({ ergebnis: "fehler", farbe: "rot", meldung: "Nicht gelöscht: Keine Verbindung: nicht ausgebucht." });
  });
});
