import { describe, expect, it } from "vitest";
import { ALLE, abhakbar, anlassVon, bezugVon, bisTag, buendelKopf, buendeln, dringendAnwenden, istDringend, markierbar, sammelHaken, druckTage, mengenText, mengeVon, mengeVorne, druckTitel, faelligText, freitagAb, gruppeVon, gruppieren, heuteRezeptHref, rezeptSlugVon, naechsteArbeitstage, naechsteTage, istWochenendtag, sonntagAb, stand, tagKurz, tagLesen, tageslisteHref, zielVon, nachPosten, ohnePackliste, postenLesen, postenTitel, type TagesZeile } from "../lib/tagesliste";
import { naechsterArbeitstag, doppeltHinweis, schonEingeplant, terminZeile } from "../lib/termin";
import { routineEingabe, routineStandard, tageText, tagUmschalten } from "../lib/routine";

const z = (p: Partial<TagesZeile>): TagesZeile =>
  ({
    schluessel: "produktion_anlass|a1|k1", bereich: "produktion", sortierung: 1, titel: "Rindscarpaccio", detail: "0.99 kg · Leidessen Roffi",
    zustaendig: null, rolle: "Koch", aktiv_min: null, faellig_am: "2026-12-04", status: "offen", erledigt_am: null, abhaken: "produktion_anlass",
    saison_id: null, anlass_id: "a1", komponente_id: "k1", welle_nr: null, link: "/kueche/?ansicht=anlaesse", herleitung: "", ...p,
  }) as unknown as TagesZeile;

describe("Tagesliste ohne Packliste", () => {
  it("lässt Auftauen und Aus dem Lager weg, Läuft ab und Entsorgen bleiben", () => {
    const l = ["auftauen|s|k", "lager|s|p", "lagerware|s|k|kg", "ablauf|p|kg|2026-12-19", "entsorgen|p|kg|2026-12-10", "produktion_anlass|a|k"].map((schluessel) => z({ schluessel }));
    expect(ohnePackliste(l).map((x) => x.schluessel.split("|")[0])).toEqual(["ablauf", "entsorgen", "produktion_anlass"]);
  });
});

describe("Tagesliste Posten", () => {
  const pat = new Set(["k-dessert"]);
  const liste = [
    z({ schluessel: "a", komponente_id: "k-dessert" }),
    z({ schluessel: "b", komponente_id: "k1" }),
    z({ schluessel: "c", bereich: "routine", komponente_id: null as unknown as string }),
  ];
  it("trennt Patisserie und Küche, Zeilen ohne Komponente gehören zur Küche", () => {
    expect(nachPosten(liste, "alle", pat).map((x) => x.schluessel)).toEqual(["a", "b", "c"]);
    expect(nachPosten(liste, "patisserie", pat).map((x) => x.schluessel)).toEqual(["a"]);
    expect(nachPosten(liste, "kueche", pat).map((x) => x.schluessel)).toEqual(["b", "c"]);
  });
  it("liest die gemerkte Wahl und benennt den Titel", () => {
    expect(postenLesen("patisserie")).toBe("patisserie");
    expect(postenLesen("x")).toBe("alle");
    expect(postenLesen(null)).toBe("alle");
    expect(postenTitel("patisserie")).toBe(" · Patisserie");
    expect(postenTitel("alle")).toBe("");
  });
});

describe("Tagesliste", () => {
  it("verlinkt das Rezept nur bei Produktion mit Rezept, Rückweg zum Tag", () => {
    const slugs = new Map([["k1", "rindscarpaccio"]]);
    expect(rezeptSlugVon(z({}), slugs)).toBe("rindscarpaccio");
    expect(rezeptSlugVon(z({ komponente_id: "k2" }), slugs)).toBeNull();
    expect(rezeptSlugVon(z({ bereich: "etiketten" }), slugs)).toBeNull();
    expect(heuteRezeptHref("kalbs hackbraten", "2026-12-17")).toBe("/rezepte/?r=kalbs%20hackbraten&von=heute&tag=2026-12-17");
  });

  it("gruppiert nach Person, sonst Rolle, sonst «Alle»", () => {
    expect(gruppeVon(z({ zustaendig: "Philip" }), "person")).toBe("Philip");
    expect(gruppeVon(z({}), "person")).toBe("Koch (Rolle)");
    expect(gruppeVon(z({ rolle: null as unknown as string }), "person")).toBe("[Rolle]");
    expect(gruppeVon(z({ bereich: "packen", rolle: null as unknown as string }), "person")).toBe(ALLE);
    expect(gruppeVon(z({ bereich: "kontrolle" }), "bereich")).toBe("Kontrolle");
  });

  it("ordnet «Alle» vor Personen vor Rollen, Überfälliges zuerst", () => {
    const g = gruppieren(
      [
        z({ schluessel: "1", titel: "B" }),
        z({ schluessel: "2", titel: "A" }),
        z({ schluessel: "3", titel: "Z", status: "ueberfaellig" }),
        z({ schluessel: "4", zustaendig: "Anna" }),
        z({ schluessel: "5", bereich: "kontrolle", sortierung: 0, titel: "Temperatur", rolle: null as unknown as string, abhaken: null as unknown as string }),
      ],
      "person",
    );
    expect(g.map((x) => x.titel)).toEqual([ALLE, "Anna", "Koch (Rolle)"]);
    expect(g[2].zeilen.map((x) => x.titel)).toEqual(["Z", "A", "B"]);
  });

  it("ordnet Bereiche nach der Sortierung der Datenbank", () => {
    const g = gruppieren([z({ bereich: "packen", sortierung: 4 }), z({ bereich: "kontrolle", sortierung: 0 }), z({})], "bereich");
    expect(g.map((x) => x.titel)).toEqual(["Kontrolle", "Produktion", "Packen und Verladen"]);
  });

  it("zählt erledigt und kennt abhakbare Aufgaben", () => {
    expect(stand([z({ status: "erledigt" }), z({}), z({ status: "abweichung" })])).toEqual({ erledigt: 1, total: 3 });
    expect(abhakbar(z({ abhaken: "tagesaufgabe" }))).toBe(true);
    expect(abhakbar(z({ abhaken: null as unknown as string }))).toBe(false);
  });

  it("liest den Tag aus der Adresse und baut Titel und Link", () => {
    expect(tagLesen("2026-12-05", "2026-12-04")).toBe("2026-12-05");
    expect(tagLesen("morgen", "2026-12-04")).toBe("2026-12-04");
    expect(tagLesen(null, "2026-12-04")).toBe("2026-12-04");
    expect(druckTitel("2026-12-04")).toBe("Tagesliste 04.12.2026");
    expect(tageslisteHref("2026-12-04", "https://gamma.atoll-os.com")).toBe("https://gamma.atoll-os.com/heute/?tag=2026-12-04");
  });
});

describe("Tagesliste am Freitag", () => {
  it("reicht am Freitag bis Sonntag, sonst nur über den Tag", () => {
    expect(bisTag("2026-12-04")).toBe("2026-12-06");
    expect(bisTag("2026-12-03")).toBe("2026-12-03");
    expect(bisTag("2026-12-05")).toBe("2026-12-05");
    expect(bisTag("2027-01-01")).toBe("2027-01-03");
  });

  it("zeigt den Tag nur für spätere Aufgaben", () => {
    expect(tagKurz("2026-12-05")).toBe("Sa 05.12.");
    expect(faelligText(z({ faellig_am: "2026-12-06" }), "2026-12-04")).toBe("So 06.12.");
    expect(faelligText(z({ faellig_am: "2026-12-04" }), "2026-12-04")).toBeNull();
    expect(faelligText(z({ faellig_am: "2026-12-01", status: "ueberfaellig" }), "2026-12-04")).toBeNull();
  });
});

describe("Einplanen", () => {
  const h = { art: "welle" as const, saisonId: "s1", welle: 1 };
  it("schlägt den nächsten Produktionstag vor", () => {
    expect(naechsterArbeitstag("2026-12-04")).toBe("2026-12-07");
    expect(naechsterArbeitstag("2026-12-07")).toBe("2026-12-08");
    expect(naechsterArbeitstag("2026-12-05")).toBe("2026-12-07");
  });
  it("baut die Zeile mit oder ohne Menge", () => {
    expect(terminZeile(h, "k1", "kg", { tag: "2026-12-07", menge: "30,5", bemerkung: " Nachproduktion " }, "2026-12-04")).toEqual({
      komponente_id: "k1", saison_id: "s1", welle_nr: 1, tag: "2026-12-07", menge: 30.5, einheit: "kg", bemerkung: "Nachproduktion",
    });
    expect(terminZeile({ art: "anlass", anlassId: "a1", anlass: "X" }, "k1", "kg", { tag: "2026-12-07", menge: "", bemerkung: "" }, "2026-12-04")).toEqual({
      komponente_id: "k1", anlass_id: "a1", tag: "2026-12-07", menge: null, einheit: null, bemerkung: null,
    });
  });
  it("lehnt Vergangenheit und falsche Menge ab", () => {
    expect(terminZeile(h, "k1", "kg", { tag: "2026-12-03", menge: "", bemerkung: "" }, "2026-12-04")).toEqual({ fehler: "Der Tag liegt in der Vergangenheit." });
    expect("fehler" in terminZeile(h, "k1", "kg", { tag: "2026-12-07", menge: "abc", bemerkung: "" }, "2026-12-04")).toBe(true);
  });
});

describe("Routinen", () => {
  it("gruppiert Routinen nach Rolle, Lager unter «Alle»", () => {
    expect(gruppeVon(z({ bereich: "routine", rolle: "Abwasch-Crew" }), "person")).toBe("Abwasch-Crew (Rolle)");
    expect(gruppeVon(z({ bereich: "routine", rolle: null as unknown as string }), "person")).toBe(ALLE);
    expect(gruppeVon(z({ bereich: "lager", rolle: null as unknown as string }), "person")).toBe(ALLE);
    expect(gruppeVon(z({ bereich: "lager" }), "bereich")).toBe("Lager");
    expect(gruppeVon(z({ bereich: "routine" }), "bereich")).toBe("Routinen");
  });

  it("schreibt Wochentage kurz", () => {
    expect(tageText([1, 2, 3, 4, 5])).toBe("Mo–Fr");
    expect(tageText([5])).toBe("Fr");
    expect(tageText([1, 3, 5])).toBe("Mo, Mi, Fr");
    expect(tageText([7, 6, 5, 4, 3, 2, 1])).toBe("täglich");
    expect(tagUmschalten([1, 5], 3)).toEqual([1, 3, 5]);
    expect(tagUmschalten([1, 3, 5], 3)).toEqual([1, 5]);
  });

  it("prüft das Formular", () => {
    expect(routineEingabe({ ...routineStandard(), name: " Grossreinigung ", wochentage: [5], rolle: " Abwasch-Crew ", zeitpunkt: "nach Ende Produktion" })).toEqual({
      name: "Grossreinigung", wochentage: [5], zeitpunkt: "nach Ende Produktion", zustaendig: null, rolle: "Abwasch-Crew",
      dauer_min: null, haccp: false, aktiv: true, reihenfolge: 100, bemerkung: null, anlaesse_naechste_woche: false,
    });
    expect(routineEingabe({ ...routineStandard(), name: "Wagen bereitstellen", wochentage: [5], anlaesse: true })).toMatchObject({ anlaesse_naechste_woche: true });
    expect(routineEingabe({ ...routineStandard(), name: "" })).toHaveProperty("fehler");
    expect(routineEingabe({ ...routineStandard(), name: "X", wochentage: [] })).toEqual({ fehler: "Mindestens einen Wochentag wählen." });
    expect(routineEingabe({ ...routineStandard(), name: "X", dauer: "1.5" })).toHaveProperty("fehler");
    expect(routineEingabe({ ...routineStandard(), name: "X", dauer: "30" })).toMatchObject({ dauer_min: 30 });
  });
});

describe("Nächste Tage", () => {
  it("bietet die nächsten Produktionstage an", () => {
    expect(naechsteArbeitstage("2026-12-04", 4)).toEqual(["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10"]);
    expect(naechsteArbeitstage("2026-12-06", 2)).toEqual(["2026-12-07", "2026-12-08"]);
  });
  it("findet den Freitag der Woche", () => {
    expect(freitagAb("2026-12-07")).toBe("2026-12-11");
    expect(freitagAb("2026-12-11")).toBe("2026-12-11");
    expect(freitagAb("2026-12-12")).toBe("2026-12-18");
  });
  it("wählt die Tage für den Druck", () => {
    expect(druckTage("2026-12-07", "2026-12-11")).toEqual(["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11"]);
    expect(druckTage("2026-12-04", "2026-12-08")).toEqual(["2026-12-04", "2026-12-07", "2026-12-08"]);
    expect(druckTage("2026-12-05", "2026-12-07")).toEqual(["2026-12-05", "2026-12-07"]);
    expect(druckTage("2026-12-17", "2026-12-21", true)).toEqual(["2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20", "2026-12-21"]);
    expect(druckTage("2026-12-19", "2026-12-20", true)).toEqual(["2026-12-19", "2026-12-20"]);
    expect(druckTage("2026-12-08", "2026-12-07")).toEqual({ fehler: "«Bis» liegt vor «Von»." });
    expect(druckTage("2026-12-01", "2026-12-31")).toHaveProperty("fehler");
  });
});

describe("zielVon", () => {
  it("öffnet im Küchenpass den Anlass der Zeile", () => {
    expect(zielVon({ link: "/kueche/?ansicht=anlaesse", anlass_id: "a1" })).toBe("/kueche/?ansicht=anlaesse&anlass=a1");
  });
  it("lässt andere Links und Zeilen ohne Anlass unverändert", () => {
    expect(zielVon({ link: "/lager/", anlass_id: null })).toBe("/lager/");
    expect(zielVon({ link: "/packliste/?service=s1", anlass_id: "a1" })).toBe("/packliste/?service=s1");
    expect(zielVon({ link: "/kueche/?welle=2", anlass_id: "a1" })).toBe("/kueche/?welle=2");
    expect(zielVon({ link: null, anlass_id: "a1" })).toBeNull();
  });
});

describe("Gleiche Positionen", () => {
  it("fasst dieselbe Komponente zusammen und lässt den Rest einzeln", () => {
    const a = z({ schluessel: "produktion_anlass|a1|k1", titel: "Sandwich Personalessen", komponente_id: "k1", detail: "1.35 kg · Weihnachtsfeier Team Gut Altstad", status: "ueberfaellig" });
    const b = z({ schluessel: "x", titel: "Ciderdressing", komponente_id: "k2", detail: "2 l · Weihnachtsfeier" });
    const c = z({ schluessel: "produktion_anlass|a2|k1", titel: "Sandwich Personalessen", komponente_id: "k1", detail: "0.45 kg · Adventsapéro Gut Altstad Meggen" });
    const r = z({ schluessel: "routine|1", bereich: "routine", titel: "Küchenreinigung", komponente_id: null as unknown as string });
    const r2 = z({ schluessel: "routine|2", bereich: "routine", titel: "Grossreinigung", komponente_id: null as unknown as string });
    const g = buendeln([a, b, c, r, r2]);
    expect(g.map((x) => x.zeilen.length)).toEqual([2, 1, 1, 1]);
    expect(g[0].titel).toBe("Sandwich Personalessen");
    expect(mengenText(g[0])).toBe("1.35 kg + 0.45 kg");
    expect(bezugVon(c)).toBe("Adventsapéro Gut Altstad Meggen");
    expect(mengeVon(z({ detail: "ganze Menge · X · eingeplant" }))).toBe("ganze Menge");
  });
});

describe("Personen vor Gewicht", () => {
  it("zeigt Personen und Gewicht nebeneinander", () => {
    const a = z({ schluessel: "produktion_anlass|a1|k1", komponente_id: "k1", detail: "9 Personen (1.35 kg) · Weihnachtsfeier Team Gut Altstad" });
    const b = z({ schluessel: "produktion_anlass|a2|k1", komponente_id: "k1", detail: "3 Personen (0.45 kg) · Adventsapéro Gut Altstad Meggen" });
    const [g] = buendeln([a, b]);
    expect(mengenText(g)).toBe("9 Personen (1.35 kg) + 3 Personen (0.45 kg)");
    expect(bezugVon(a)).toBe("Weihnachtsfeier Team Gut Altstad");
    expect(mengeVon(z({ detail: "ganze Menge (12 Personen) · X · eingeplant" }))).toBe("ganze Menge (12 Personen)");
  });
});

describe("Doppelt einplanen", () => {
  it("erkennt einen offenen Termin am selben Tag mit gleicher Menge", () => {
    const offen = { tag: "2026-12-07", menge: null, erledigt_am: null };
    expect(schonEingeplant([offen], { tag: "2026-12-07", menge: null })).toBe(true);
    expect(schonEingeplant([offen], { tag: "2026-12-08", menge: null })).toBe(false);
    expect(schonEingeplant([offen], { tag: "2026-12-07", menge: 2 })).toBe(false);
    expect(schonEingeplant([{ ...offen, erledigt_am: "2026-12-07T10:00:00Z" }], { tag: "2026-12-07", menge: null })).toBe(false);
    expect(schonEingeplant([{ tag: "2026-12-07", menge: 2 as unknown as number, erledigt_am: null }], { tag: "2026-12-07", menge: 2 })).toBe(true);
  });
});

describe("Warnung vor dem doppelten Einplanen", () => {
  const t = { tag: "2026-12-22", menge: null, einheit: null, erledigt_am: null };
  it("nennt die offenen Termine, Teilmengen mit ihrer Menge", () => {
    expect(doppeltHinweis([t, { ...t, tag: "2026-12-23", menge: 2, einheit: "kg" }], "alles (5 kg)")).toBe("22.12.2026: alles (5 kg), 23.12.2026: 2.00 kg. Zusätzlich einplanen?");
  });
  it("schweigt ohne Termin und bei erledigten", () => {
    expect(doppeltHinweis([], "alles")).toBeNull();
    expect(doppeltHinweis([{ ...t, erledigt_am: "2026-12-22T10:00:00Z" }], "alles")).toBeNull();
  });
});

describe("Bündel mit Total", () => {
  const a = z({ schluessel: "produktion_anlass|a1|k1", titel: "Sandwich Personalessen", komponente_id: "k1", anlass_id: "a1", abhaken: "produktion_anlass", detail: "9 Personen (1.35 kg) · Weihnachtsfeier Team Gut Altstad" });
  const b = z({ schluessel: "produktion_anlass|a2|k1", titel: "Sandwich Personalessen", komponente_id: "k1", anlass_id: "a2", abhaken: "produktion_anlass", detail: "3 Personen (0.45 kg) · Adventsapéro Gut Altstad Meggen" });

  it("nimmt das Total aus der Datenbank und zählt die Anlässe", () => {
    const [g] = buendeln([a, b]);
    const summen = new Map([["k1", { komponente_id: "k1", zeilen: 2, anlaesse: 2, total: "12 Personen (1.8 kg)", herleitung: "Summe von 2 Zeilen: 1.35 kg + 0.45 kg" }]]);
    expect(buendelKopf(g, summen)).toEqual({ total: "12 Personen (1.8 kg)", herleitung: "Summe von 2 Zeilen: 1.35 kg + 0.45 kg", anzahl: "Für 2 Anlässe" });
    expect(anlassVon(a)).toBe("Weihnachtsfeier Team Gut Altstad");
  });

  it("zeigt ohne Total die Mengen nebeneinander", () => {
    const [g] = buendeln([a, b]);
    expect(buendelKopf(g, new Map()).total).toBe("9 Personen (1.35 kg) + 3 Personen (0.45 kg)");
  });

  it("Sammel-Häkchen hakt die offenen ab und nimmt bei allen erledigten alle zurück", () => {
    const fertig = { ...a, status: "erledigt" };
    let [g] = buendeln([fertig, b]);
    let s = sammelHaken(g);
    expect(s.an).toBe(true);
    expect(s.zeilen.map((x) => x.schluessel)).toEqual([b.schluessel]);
    expect(s.teilweise).toBe(true);
    [g] = buendeln([fertig, { ...b, status: "erledigt" }]);
    s = sammelHaken(g);
    expect(s.an).toBe(false);
    expect(s.zeilen).toHaveLength(2);
  });
});

describe("Wochenendeinsatz", () => {
  it("Schnellauswahl zeigt Samstag und Sonntag zwischen den Produktionstagen", () => {
    expect(naechsteTage("2026-12-17", 4)).toEqual(["2026-12-18", "2026-12-19", "2026-12-20", "2026-12-21", "2026-12-22", "2026-12-23"]);
    expect(naechsteTage("2026-12-14", 2)).toEqual(["2026-12-15", "2026-12-16"]);
    expect(naechsteTage("2026-12-19", 1)).toEqual(["2026-12-20", "2026-12-21"]);
  });
  it("erkennt Wochenendtage und den Sonntag des Einsatzes", () => {
    expect(istWochenendtag("2026-12-19")).toBe(true);
    expect(istWochenendtag("2026-12-20")).toBe(true);
    expect(istWochenendtag("2026-12-18")).toBe(false);
    expect(sonntagAb("2026-12-19")).toBe("2026-12-20");
    expect(sonntagAb("2026-12-20")).toBe("2026-12-20");
  });
});

describe("mengeVorne", () => {
  it("hebt nur Mengen der Produktion hervor", () => {
    expect(mengeVorne({ bereich: "produktion", detail: "48 kg · Lager" })).toBe(true);
    expect(mengeVorne({ bereich: "produktion", detail: "ganze Menge · X" })).toBe(false);
    expect(mengeVorne({ bereich: "kontrolle", detail: "4 von 7 gemessen" })).toBe(false);
  });
});

describe("Tagesliste dringend", () => {
  const liste = [
    z({ schluessel: "a", titel: "Aprikosen", status: "ueberfaellig", komponente_id: "k1" }),
    z({ schluessel: "b", titel: "Bouillon", komponente_id: "k2" }),
    z({ schluessel: "c", titel: "Crêpes", komponente_id: "k3" }),
    z({ schluessel: "d", titel: "Bouillon", komponente_id: "k2", anlass_id: "a2" }),
  ];
  it("stellt Dringendes in der Gruppe vor Überfälliges und zieht das ganze Produkt mit nach oben", () => {
    const [g] = gruppieren(dringendAnwenden(liste, new Set(["d"])), "bereich");
    expect(g.zeilen.map((x) => x.schluessel)).toEqual(["d", "a", "b", "c"]);
    expect(buendeln(g.zeilen).map((b) => b.titel)).toEqual(["Bouillon", "Aprikosen", "Crêpes"]);
  });
  it("zeigt den Hinweis nur, solange die Produktion offen ist", () => {
    expect(istDringend(z({ dringend: true }))).toBe(true);
    expect(istDringend(z({ dringend: true, status: "erledigt" }))).toBe(false);
    expect(istDringend(z({}))).toBe(false);
  });
  it("lässt nur Produktion markieren", () => {
    expect(markierbar(z({}))).toBe(true);
    expect(markierbar(z({ bereich: "routine", komponente_id: null as unknown as string }))).toBe(false);
  });
});
