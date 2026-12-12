// Mep-Liste › Mitnehmen (Vorschlag 12.12.2026, von Dominik freigegeben): was an Speisen, Lebensmitteln und
// Basisprodukten zum Service mit muss. Kein Geschirr, kein Material.
// Mengen und Stand rechnet die Datenbank (Views packliste und packliste_ohne_etikett); hier nur Gruppieren und Beschriften.
import { formatZahl } from "./format";
import { mepMenge } from "./mep";
import { standText, type OhneEtikett, type Zeile } from "./packliste";

export type FreieZeile = { id: string; was: string; menge: string | null; kuerzel: string | null; geaendert_am: string };
export type MitnehmenHaken = { schluessel: string; kuerzel: string | null; erledigt_am: string };

export type MitnehmenZeile = {
  /** Schlüssel für das Häkchen: p: Produkt mit Etikett, k: Komponente ohne Etikett, f: freie Zeile. */
  schluessel: string;
  name: string;
  menge: string;
  herleitung: string | null;
  hinweis: string | null;
  lagerort: string | null;
  stand: { text: string; pill: "ok" | "info" | "warn" | "critical" | "neutral" } | null;
  frei: FreieZeile | null;
  haken: MitnehmenHaken | null;
};

/** Lagerort (Kühlstelle) eines Produkts, für die Sortierung: zuerst nach Ort, dann Kategorie und Name. */
export type Lagerort = { name: string; reihenfolge: number };

export type MitnehmenGruppe = { titel: string; erklaerung: string; zeilen: MitnehmenZeile[] };

const vergleich = (a: string | null, b: string | null) => (a ?? "").localeCompare(b ?? "", "de-CH");

/** Grund aus packliste_ohne_etikett in Küchensprache. */
export function grundText(grund: string | null): string {
  switch (grund) {
    case "Status Zukauf": return "Zukauf";
    case "nur vor Ort": return "vor Ort";
    case "Status offen": return "System offen";
    case "kein Produkt": return "ohne Etikett";
    default: return grund ?? "";
  }
}

function beutelText(z: Zeile): string | null {
  const b = z.beutel ?? 0;
  if (!b) return null;
  return `${formatZahl(b, 0)} Beutel${z.kisten ? ` in ${formatZahl(z.kisten, 0)} ${z.kisten === 1 ? "Kiste" : "Kisten"}` : ""}`;
}

const ortReihe = (o: Lagerort | undefined) => (o ? o.reihenfolge : Number.MAX_SAFE_INTEGER);

/**
 * Drei Gruppen: mit Etikett (aus der Packliste), ohne Etikett (Zukauf, vor Ort, Lagerware, System offen) und frei erfasst.
 * Sortiert nach Lagerort (Reihenfolge der Kühlstelle, ohne Ort am Schluss), dann Kategorie und Name, damit man jeden Ort
 * nur einmal abläuft. orte: Produkt-ID bzw. Komponenten-ID → Lagerort. Leere Gruppen fallen weg.
 */
export function mitnehmenGruppen(
  mit: Zeile[],
  ohne: OhneEtikett[],
  frei: FreieZeile[],
  haken: MitnehmenHaken[],
  orte: Map<string, Lagerort> = new Map(),
): MitnehmenGruppe[] {
  const h = new Map(haken.map((x) => [x.schluessel, x]));
  const ort = (id: string | null) => (id ? orte.get(id) : undefined);
  const etikett: MitnehmenZeile[] = [...mit]
    .sort((a, b) => ortReihe(ort(a.produkt_id)) - ortReihe(ort(b.produkt_id)) || vergleich(a.kategorie, b.kategorie) || vergleich(a.produkt, b.produkt))
    .map((z) => {
      const schluessel = `p:${z.produkt_id ?? z.produkt ?? ""}:${z.einheit ?? ""}`;
      return {
        schluessel,
        name: z.produkt ?? "[Produkt]",
        // Ohne Soll (Menge im Menü fehlt): Platzhalter statt geschätzter Menge.
        menge: z.soll === null ? `[Menge] ${z.einheit ?? ""}`.trim() : mepMenge(z.soll, z.einheit),
        herleitung: z.herleitung,
        hinweis: beutelText(z),
        lagerort: ort(z.produkt_id)?.name ?? null,
        stand: z.status === "ohne_soll" ? null : standText(z.status),
        frei: null,
        haken: h.get(schluessel) ?? null,
      };
    });
  const ohneEtikett: MitnehmenZeile[] = [...ohne]
    .sort((a, b) => ortReihe(ort(a.komponente_id)) - ortReihe(ort(b.komponente_id)) || vergleich(a.kategorie, b.kategorie) || vergleich(a.komponente, b.komponente))
    .map((z) => {
      const schluessel = `k:${z.komponente_id ?? z.komponente ?? ""}:${z.einheit ?? ""}`;
      return {
        schluessel,
        name: z.komponente ?? "[Komponente]",
        menge: mepMenge(z.menge, z.einheit),
        herleitung: null,
        hinweis: grundText(z.grund),
        lagerort: ort(z.komponente_id)?.name ?? null,
        stand: null,
        frei: null,
        haken: h.get(schluessel) ?? null,
      };
    });
  const freie: MitnehmenZeile[] = [...frei]
    .sort((a, b) => a.geaendert_am.localeCompare(b.geaendert_am) || a.id.localeCompare(b.id))
    .map((f) => ({
      schluessel: `f:${f.id}`,
      name: f.was,
      menge: f.menge ?? "",
      herleitung: null,
      hinweis: f.kuerzel,
      lagerort: null,
      stand: null,
      frei: f,
      haken: h.get(`f:${f.id}`) ?? null,
    }));
  return [
    { titel: "Mit Etikett", erklaerung: "Aus der Packliste: Beutel und Basisprodukte, die in der Scan-App gepackt werden.", zeilen: etikett },
    { titel: "Ohne Etikett", erklaerung: "Zukauf, Lagerware und was vor Ort gemacht wird.", zeilen: ohneEtikett },
    { titel: "Zusätzlich", erklaerung: "Von Hand erfasst.", zeilen: freie },
  ].filter((g) => g.zeilen.length > 0);
}
