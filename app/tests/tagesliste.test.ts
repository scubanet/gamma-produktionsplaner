import { describe, expect, it } from "vitest";
import { ALLE, abhakbar, druckTitel, gruppeVon, gruppieren, stand, tagLesen, tageslisteHref, type TagesZeile } from "../lib/tagesliste";

const z = (p: Partial<TagesZeile>): TagesZeile =>
  ({
    schluessel: "produktion_anlass|a1|k1", bereich: "produktion", sortierung: 1, titel: "Rindscarpaccio", detail: "0.99 kg · Leidessen Roffi",
    zustaendig: null, rolle: "Koch", aktiv_min: null, faellig_am: "2026-12-04", status: "offen", erledigt_am: null, abhaken: "produktion_anlass",
    saison_id: null, anlass_id: "a1", komponente_id: "k1", welle_nr: null, link: "/kueche/?ansicht=anlaesse", herleitung: "", ...p,
  }) as unknown as TagesZeile;

describe("Tagesliste", () => {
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
        z({ schluessel: "5", bereich: "kontrolle", sortierung: 0, titel: "Temperatur", abhaken: null as unknown as string }),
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
