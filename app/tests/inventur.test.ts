import { describe, expect, it } from "vitest";
import { abschluss, anzahlLesen, einreihen, fortschritt, positionen, ueberlagern, zahlLesen, type Auftrag, type BeutelStand, type Zaehlung } from "../lib/inventur";
import { inventarZeilen } from "../lib/inventur-excel";

const stand = (o: Partial<BeutelStand>): BeutelStand => ({
  inventur_id: "i", produkt_id: "p1", produkt_code: "P0001", produkt: "Sauce", kategorie: "Sauce", einheit: "kg", inhalt: 2, lagerort_id: "A", soll: 5, gezaehlt: null,
  sicher: 0, gefunden: 0, fehlt: null, ohne_etikett: null, abgelaufen: 0, fruehestes_datum: null, orte: null, status: "nicht_gezaehlt", groesse_pruefen: false, bewegt: false, ...o,
}) as BeutelStand;
const z = (o: Partial<Zaehlung>): Zaehlung => ({ id: "z", lagerort_id: "A", produkt_id: "p1", artikel_id: null, bezeichnung: "Sauce", einheit: "kg", anzahl: 2, inhalt: 2, menge: 4, ...o });
const b = (o: object = {}): Auftrag => ({ art: "beutel", id: "a1", inventur: "i", zeit: "2026-12-31T08:00:00Z", ort: "A", produkt: "p1", bezeichnung: "Sauce", einheit: "kg", inhalt: 2, anzahl: 3, koch: null, ...o }) as Auftrag;

describe("Inventur: Positionen pro Ort", () => {
  it("schlägt am Lagerort das Soll vor, am zweiten Ort nur, was noch fehlt", () => {
    expect(positionen([stand({})], [], "A")[0]).toMatchObject({ erwartet: 5, offen: true, hier: null });
    expect(positionen([stand({})], [z({ lagerort_id: "B" })], "A")[0]).toMatchObject({ andere: 2, erwartet: 3, offen: true });
    expect(positionen([stand({})], [z({ lagerort_id: "B" })], "B")[0]).toMatchObject({ hier: 2, offen: false });
  });
  it("führt ohne Lagerort nur, was noch nirgends gezählt ist", () => {
    const ohne = [stand({ lagerort_id: null })];
    expect(positionen(ohne, [], null)).toHaveLength(1);
    expect(positionen(ohne, [z({})], null)).toHaveLength(0);
  });
  it("zählt 0 als gezählt", () => {
    expect(fortschritt(positionen([stand({}), stand({ produkt_id: "p2", produkt: "Jus" })], [z({ anzahl: 0 })], "A"))).toEqual({ gezaehlt: 1, total: 2 });
  });
});

describe("Inventur ohne Netz", () => {
  it("ersetzt eine wartende Zahl derselben Position, andere bleiben", () => {
    const l = einreihen(einreihen([b()], b({ id: "a2", anzahl: 4 })), b({ id: "a3", ort: "B" }));
    expect(l.map((a) => a.id)).toEqual(["a2", "a3"]);
  });
  it("überlagert gespeicherte Zählungen mit wartenden, auch das Löschen", () => {
    expect(ueberlagern([z({})], [b()])).toMatchObject([{ anzahl: 3, wartet: true }]);
    expect(ueberlagern([z({})], [{ art: "loeschen", id: "l", inventur: "i", zeit: "", ziel: "z" }])).toEqual([]);
  });
  it("zeigt ein neu gezähltes Produkt, das im Bestand fehlt", () => {
    expect(positionen([], ueberlagern([], [b({ produkt: "p9", bezeichnung: "Neu" })]), "A")).toMatchObject([{ produkt: "Neu", hier: 3, soll: 0 }]);
  });
});

describe("Inventur: Zahlen und Abschluss", () => {
  it("liest Komma und Punkt, weist Text und negative Zahlen ab", () => {
    expect([zahlLesen("2,5"), zahlLesen(" 1.25 "), zahlLesen("-1"), zahlLesen("1kg"), zahlLesen("")]).toEqual([2.5, 1.25, null, null, null]);
    expect([anzahlLesen("12"), anzahlLesen("1.5"), anzahlLesen("5001")]).toEqual([12, null, null]);
  });
  it("trennt Fehlmengen, Unvollständiges und nicht Gezähltes", () => {
    const a = abschluss([stand({}), stand({ status: "weniger", gezaehlt: 3, fehlt: 2 }), stand({ status: "unvollstaendig", gezaehlt: 1, abgelaufen: 1 })]);
    expect([a.nichtGezaehlt.length, a.weniger.length, a.unvollstaendig.length, a.abgelaufen.length]).toEqual([1, 1, 1, 0]);
  });
});

describe("Inventarliste Excel", () => {
  const leer = { code: null, gruppe: null, orte: null, inhalt: null, soll: null, gezaehlt: 1, status: "gezaehlt", herleitung: null };
  it("schreibt Zahlen als Zahlen, ohne Preis den Platzhalter, nicht Gezähltes leer", () => {
    const zeilen = inventarZeilen(
      { name: "Inventur 31.12.2026", stichtag: "2026-12-31", gebucht: false },
      [
        { ...leer, art: "zukauf", bezeichnung: "Öl", einheit: "l", menge: 16.2, preis: 4.5, wert: 72.9 },
        { ...leer, art: "zukauf", bezeichnung: "Mehl", einheit: "Sack", menge: 2.5, preis: null, wert: null },
        { ...leer, art: "beutel", bezeichnung: "Gratin", einheit: "kg", menge: null, preis: null, wert: null, status: "nicht_gezaehlt" },
      ],
      [{ art: "zukauf", positionen: 2, gezaehlt: 2, ohne_preis: 1, wert: 72.9 }],
    );
    expect(zeilen[4].map((c) => c.value)).toEqual(["Zukauf und Rohware", 72.9, 2, 1, 0]);
    const daten = zeilen.slice(-3).map((r) => [r[2].value, r[9].value, r[10].value, r[11].value]);
    expect(daten).toEqual([["Gratin", "", "", ""], ["Mehl", 2.5, "[Preis]", "[Preis]"], ["Öl", 16.2, 4.5, 72.9]]);
  });
});
