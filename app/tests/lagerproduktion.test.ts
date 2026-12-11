import { describe, expect, it } from "vitest";
import { lagerEingabe, lagerErledigt, lagerHaltbar, lagerIdAusSchluessel, lagerListe, lagerUnterzeile, type LagerZeile } from "../lib/lagerproduktion";
import { ansichtLesen } from "../lib/kleinanlass";
import { abhakbar } from "../lib/tagesliste";

const z = (p: Partial<LagerZeile>): LagerZeile =>
  ({
    id: "l1", komponente_id: "k1", komponente: "Gemüsefond", kategorie: "Basiskomponenten", tag: "2026-12-11", menge: 600, einheit: "l",
    bemerkung: null, zustaendig: null, erledigt_am: null, produziert_am: null, kuerzel: null, erstellt_am: "2026-12-11T07:00:00Z",
    zuteilung_status: "ok", haltbarkeit_tage: 180, produkt_id: "p1", produkt_code: "P0615", rezept_slug: "gemuesefond",
    haltbar_bis: "2027-06-09", beutel: 0, beutel_im_lager: 0, menge_beutel: 0, herleitung: null, ...p,
  }) as LagerZeile;

describe("Lagerproduktion ohne Anlass", () => {
  it("prüft die Eingabe", () => {
    const f = { komponente: "k1", menge: "600", einheit: "l", tag: "2026-12-11", bemerkung: " 3 Chargen " };
    expect(lagerEingabe(f)).toEqual({ komponente_id: "k1", menge: 600, einheit: "l", tag: "2026-12-11", bemerkung: "3 Chargen" });
    expect(lagerEingabe({ ...f, menge: "2,5", bemerkung: "" })).toMatchObject({ menge: 2.5, bemerkung: null });
    expect(lagerEingabe({ ...f, komponente: "" })).toEqual({ fehler: "Bitte ein Produkt wählen." });
    expect(lagerEingabe({ ...f, menge: "0" })).toHaveProperty("fehler");
    expect(lagerEingabe({ ...f, menge: "1.2345" })).toHaveProperty("fehler");
    expect(lagerEingabe({ ...f, einheit: "g" })).toHaveProperty("fehler");
    expect(lagerEingabe({ ...f, tag: "" })).toHaveProperty("fehler");
  });

  it("zeigt offene zuerst (ältester Tag oben, nie überfällig), erledigte der letzten 14 Tage danach", () => {
    const zeilen = [
      z({ id: "a", komponente: "Spät", tag: "2026-12-15" }),
      z({ id: "b", komponente: "Alt offen", tag: "2026-11-01" }),
      z({ id: "c", komponente: "Erledigt neu", erledigt_am: "x", produziert_am: "2026-12-10" }),
      z({ id: "d", komponente: "Erledigt alt", erledigt_am: "x", produziert_am: "2026-11-01" }),
    ];
    const h = new Map<string, string | null>();
    expect(lagerListe(zeilen, h, "offen", "", "2026-12-11").map((x) => x.id)).toEqual(["b", "a"]);
    expect(lagerListe(zeilen, h, "erledigt", "", "2026-12-11").map((x) => x.id)).toEqual(["c"]);
    expect(lagerListe(zeilen, h, "alle", "", "2026-12-11").map((x) => x.id)).toEqual(["b", "a", "c"]);
    expect(lagerListe(zeilen, h, "offen", "erledigt alt", "2026-12-11").map((x) => x.id)).toEqual(["d"]);
    // Häkchen auf dem Gerät gilt, bis der neue Stand da ist.
    expect(lagerListe(zeilen, new Map([["a", "jetzt"]]), "offen", "", "2026-12-11").map((x) => x.id)).toEqual(["b"]);
    expect(lagerErledigt(zeilen[2], new Map([["c", null]]))).toBe(false);
  });

  it("bildet die Texte", () => {
    expect(lagerUnterzeile(z({}), false)).toBe("geplant 11.12.2026");
    expect(lagerUnterzeile(z({ produziert_am: "2026-12-10", kuerzel: "DW" }), true)).toBe("produziert 10.12.2026 (DW) · noch keine Etiketten");
    expect(lagerUnterzeile(z({ produziert_am: "2026-12-10", beutel: 4, beutel_im_lager: 3 }), true)).toBe("produziert 10.12.2026 · 3 von 4 Beuteln im Lager");
    expect(lagerHaltbar(z({}))).toBe("haltbar bis 09.06.2027");
    expect(lagerHaltbar(z({ haltbar_bis: null }))).toBe("haltbar bis [Systemzuteilung]");
  });

  it("liest die Id aus dem Schlüssel der Tagesliste und lässt die Zeile abhaken", () => {
    expect(lagerIdAusSchluessel("lagerproduktion|abc")).toBe("abc");
    expect(lagerIdAusSchluessel("termin|abc")).toBeNull();
    expect(abhakbar({ abhaken: "lagerproduktion" })).toBe(true);
  });

  it("Küchenpass kennt die Ansicht «Lager»", () => {
    expect([ansichtLesen("lager"), ansichtLesen("anlaesse"), ansichtLesen("x")]).toEqual(["lager", "anlaesse", "saison"]);
  });
});
