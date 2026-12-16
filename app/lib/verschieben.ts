// Produktion auf «Heute» auf einen späteren Tag verschieben (Wunsch Dominik 16.12.2026).
// Kein eigenes Datenmodell: eine Zeile der Checkliste wird als Termin ohne Menge eingeplant (tagesliste blendet sie
// am ursprünglichen Tag dann aus), ein Termin oder eine Lagerproduktion bekommt einen neuen Tag.
import type { Database } from "./database.types";
import { formatDatum } from "./format";
import { lagerIdAusSchluessel } from "./lagerproduktion";
import type { TagesZeile } from "./tagesliste";

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export type Verschieben =
  | { art: "neuer_termin"; zeile: Database["public"]["Tables"]["produktion_termin"]["Insert"] }
  | { art: "termin"; id: string; tag: string }
  | { art: "lagerproduktion"; id: string; tag: string };

/** Lässt sich die Zeile verschieben? Nur offene Produktion (Checkliste, eingeplanter Termin, Lagerproduktion). */
export function verschiebbar(z: TagesZeile): boolean {
  if (z.erledigt_am || z.status === "erledigt" || !z.komponente_id) return false;
  if (z.abhaken === "produktion") return !!z.saison_id && !!z.welle_nr;
  if (z.abhaken === "produktion_anlass") return !!z.anlass_id;
  if (z.abhaken === "termin") return !!z.termin_id;
  if (z.abhaken === "lagerproduktion") return !!lagerIdAusSchluessel(z.schluessel);
  return false;
}

const istWochenende = (iso: string) => [0, 6].includes(new Date(`${iso}T12:00:00Z`).getUTCDay());

/**
 * Prüft den neuen Tag und baut, was gespeichert wird. Gesperrt wird nur, was nicht geht (Vergangenheit, gleicher Tag);
 * alles andere ist ein Hinweis (Toleranz statt starrer Regeln, Dominik 05.12.2026).
 */
export function verschiebenPlan(z: TagesZeile, tag: string, heute: string): Verschieben | { fehler: string } {
  if (!verschiebbar(z)) return { fehler: "Diese Zeile lässt sich nicht verschieben." };
  if (!ISO.test(tag)) return { fehler: "Tag fehlt." };
  if (tag < heute) return { fehler: "Der Tag liegt in der Vergangenheit." };
  if (z.faellig_am && tag === z.faellig_am) return { fehler: `${z.titel} steht schon auf ${formatDatum(tag)}.` };
  if (z.abhaken === "termin") return { art: "termin", id: z.termin_id!, tag };
  if (z.abhaken === "lagerproduktion") return { art: "lagerproduktion", id: lagerIdAusSchluessel(z.schluessel)!, tag };
  const von = z.faellig_am ? `verschoben vom ${formatDatum(z.faellig_am)}` : "verschoben";
  return {
    art: "neuer_termin",
    zeile: {
      komponente_id: z.komponente_id!,
      ...(z.abhaken === "produktion" ? { saison_id: z.saison_id!, welle_nr: z.welle_nr! } : { anlass_id: z.anlass_id! }),
      tag,
      menge: null,
      einheit: null,
      bemerkung: von,
    },
  };
}

/** Gelbe Hinweise zum gewählten Tag; sperren nichts. */
export function verschiebenHinweise(tag: string, ersterService: string | null): string[] {
  const h: string[] = [];
  if (ISO.test(tag) && istWochenende(tag)) h.push("Am Wochenende wird nicht produziert.");
  if (ersterService && ISO.test(tag)) {
    if (tag > ersterService) h.push(`Der Anlass ist schon am ${formatDatum(ersterService)}.`);
    else if (tag === ersterService) h.push(`Am Anlasstag selbst (${formatDatum(ersterService)}) produzieren: nur, wenn das bewusst so geplant ist.`);
  }
  return h;
}
