import { describe, expect, it } from "vitest";
import {
  balkenBreite, erfassenArgumente, fertigVorschlag, standNach, teilHref, teilLabel, teilMenge, teilSchluessel, teilZeile, type TeilStand,
} from "../lib/teilproduktion";

const SAISON = "4a3e5f59";
const GRATIN = "31dba281";

// Stand wie aus teilproduktion_stand (Kartoffelgratin Welle 1: 40 von 99 kg, geprüft gegen die Datenbank am 01.12.2026).
const stand = (p: Partial<TeilStand>): TeilStand => ({
  saison_id: SAISON, welle_nr: 1, anlass_id: null, komponente_id: GRATIN, komponente: "Kartoffelgratin", kategorie: "Stärkebeilage",
  herkunft: "Welle 1", einheit: "kg", bedarf: 99, produziert: 40, rest: 59, prozent: 40, teile: 1, erster_tag: "2026-12-01",
  letzter_tag: "2026-12-01", haltbarkeit_tage: 180, haltbar_bis: "2027-05-30", erledigt: false,
  stand_text: "40 von 99 kg produziert, Rest 59 kg", herleitung: "", ...p,
});

describe("Teilproduktion", () => {
  it("findet den Stand einer Welle und eines Kleinanlasses über denselben Schlüssel", () => {
    const m = standNach([stand({}), stand({ saison_id: null, welle_nr: null, anlass_id: "roffi", herkunft: "Leidessen Roffi" })]);
    expect(m.get(teilSchluessel({ art: "welle", saisonId: SAISON, welle: 1 }, GRATIN))?.produziert).toBe(40);
    expect(m.get(teilSchluessel({ art: "anlass", anlassId: "roffi", anlass: "" }, GRATIN))?.herkunft).toBe("Leidessen Roffi");
    expect(m.get(teilSchluessel({ art: "welle", saisonId: SAISON, welle: 2 }, GRATIN))).toBeUndefined();
  });

  it("begrenzt den Balken auf 0 bis 100 Prozent", () => {
    expect(balkenBreite(stand({}))).toBe(40);
    expect(balkenBreite(stand({ prozent: 130 }))).toBe(100);
    expect(balkenBreite(stand({ prozent: null }))).toBe(0);
    expect(balkenBreite(undefined)).toBe(0);
  });

  it("schlägt «damit fertig» erst vor, wenn die Teilmenge den Rest deckt", () => {
    expect(fertigVorschlag(59, 40)).toBe(false);
    expect(fertigVorschlag(59, 59)).toBe(true);
    expect(fertigVorschlag(59, 60)).toBe(true);
    expect(fertigVorschlag(null, 99)).toBe(false);
    expect(fertigVorschlag(59, null)).toBe(false);
  });

  it("liest die Menge mit Punkt oder Komma, über 0 und mit höchstens 3 Stellen", () => {
    expect(teilMenge("40")).toBe(40);
    expect(teilMenge(" 20,5 ")).toBe(20.5);
    expect(teilMenge("0")).toHaveProperty("fehler");
    expect(teilMenge("1.2345")).toHaveProperty("fehler");
    expect(teilMenge("-3")).toHaveProperty("fehler");
    expect(teilMenge("")).toHaveProperty("fehler");
  });

  it("gibt Saison und Welle oder den Anlass mit, das Datum nur, wenn es nicht heute ist", () => {
    expect(erfassenArgumente({ art: "welle", saisonId: SAISON, welle: 1 }, GRATIN, 40, "kg", "2026-12-01", "2026-12-01", false)).toEqual({
      p_komponente: GRATIN, p_menge: 40, p_einheit: "kg", p_saison: SAISON, p_welle: 1, p_fertig: false,
    });
    expect(erfassenArgumente({ art: "anlass", anlassId: "roffi", anlass: "Roffi" }, GRATIN, 2.4, "kg", "2026-11-30", "2026-12-01", true)).toEqual({
      p_komponente: GRATIN, p_menge: 2.4, p_einheit: "kg", p_anlass: "roffi", p_produziert_am: "2026-11-30", p_fertig: true,
    });
  });

  it("beschriftet Teilmengen und springt in den Küchenpass", () => {
    expect(teilZeile({ produziert_am: "2026-12-01", menge: 40, einheit: "kg" }, 0)).toBe("01.12.2026 · 40.00 kg · noch keine Etiketten");
    expect(teilZeile({ produziert_am: "2026-12-01", menge: 40, einheit: "kg" }, 16)).toBe("01.12.2026 · 40.00 kg · 16 Beutel etikettiert");
    expect(teilLabel({ art: "welle", saisonId: SAISON, welle: 1 }, "2026-12-01")).toBe("Welle 1 · Teilmenge vom 01.12.2026");
    expect(teilHref(stand({}))).toBe("/kueche/?welle=1");
    expect(teilHref(stand({ anlass_id: "roffi", welle_nr: null }))).toBe("/kueche/?ansicht=anlaesse&anlass=roffi");
  });
});
