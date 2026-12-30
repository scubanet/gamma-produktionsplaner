// Etiketten für Beutel (Etappe 1). Vorschlag, Vorschau-Felder und das Anlegen kommen aus der Datenbank
// (Views etikett_vorschlag und etikett_beutel, Funktion etiketten_erstellen); hier wird nur die Eingabe geprüft und Text gebildet.
import type { Database } from "./database.types";
import { formatDatum, formatMenge } from "./format";

/** Vorschlag aus etikett_vorschlag (Welle) oder etikett_vorschlag_anlass (Kleinanlass): die Spalten, die der Dialog liest. */
export type EtikettVorschlag = Pick<
  Database["public"]["Views"]["etikett_vorschlag"]["Row"],
  | "einheit" | "menge_pro_beutel" | "beutel" | "liter_annahme" | "status" | "beutel_vorhanden" | "beutel_rest" | "menge_vorhanden"
  | "herleitung" | "produkt_code" | "produkt" | "kategorie" | "tk" | "lagerung" | "regeneration" | "allergene"
>;
export type EtikettFormular = { anzahl: string; menge: string; produziert_am: string; verbrauchen_bis: string; koch_id: string; einheit: string };
/** Aktiver Koch aus der Tabelle koch: Auswahl im Dialog, Name auf dem Etikett. */
export type Koch = { id: string; name: string };
/** Produktionstag und das Verbrauchsdatum, das die Datenbank dafür gerechnet hat. */
export type EtikettGrundlage = { produziert_am: string | null; haltbar_bis: string | null; haltbarkeit_tage: number | null };
export type EtikettArgumente = { p_anzahl: number; p_menge: number; p_einheit: string; p_koch?: string; p_produziert_am: string; p_verbrauchen_bis?: string };

/** Produktionstag für neue Beutel aus der Funktion etikett_produktionstag: Nachproduktion = heute, sonst der Tag der Zeile. */
export type EtikettTag = Database["public"]["Functions"]["etikett_produktionstag"]["Returns"][number];

/** Einheiten für die Menge pro Beutel (Wunsch Dominik 30.12.2026: Kilo, Liter oder Stück wählbar). */
export const ETIKETT_EINHEITEN = [{ value: "kg", label: "kg" }, { value: "l", label: "Liter" }, { value: "Stk", label: "Stück" }];

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Vorbelegung: was nach den schon etikettierten Beuteln noch fehlt, und die Füllmenge pro Beutel. Ohne Vorschlag leer.
 * Der Koch: der zuletzt gewählte, wenn es ihn noch gibt. Die Einheit: die des Bedarfs, sonst die der Zeile, sonst kg.
 */
export function etikettFormular(v: EtikettVorschlag | null, g: EtikettGrundlage, koch = "", einheit: string | null = null): EtikettFormular {
  return {
    anzahl: v?.beutel_rest ? String(v.beutel_rest) : "",
    menge: v?.menge_pro_beutel != null ? String(v.menge_pro_beutel) : "",
    produziert_am: g.produziert_am ?? "",
    verbrauchen_bis: "",
    koch_id: koch,
    einheit: v?.einheit ?? einheit ?? "kg",
  };
}

/**
 * Andere Einheit gewählt. Zwischen kg und l bleibt die Menge stehen; von oder zu Stück wird sie geleert, weil «2 kg» nicht «2 Stück» sind.
 * Zurück zur Einheit des Vorschlags gilt wieder dessen Füllmenge.
 */
export function einheitWechsel(f: EtikettFormular, einheit: string, v: EtikettVorschlag | null): Pick<EtikettFormular, "einheit" | "menge"> {
  if (einheit === f.einheit || (einheit !== "Stk" && f.einheit !== "Stk")) return { einheit, menge: f.menge };
  return { einheit, menge: v?.einheit === einheit && v.menge_pro_beutel != null ? String(v.menge_pro_beutel) : "" };
}

/** Hinweis, wenn die gewählte Einheit nicht die des Bedarfs ist: was dann nicht mehr zusammengezählt wird. Sperrt nichts. */
export function einheitHinweis(einheit: string, bedarf: string | null): string | null {
  if (!bedarf || einheit === bedarf) return null;
  const name = (e: string) => ETIKETT_EINHEITEN.find((x) => x.value === e)?.label ?? e;
  return einheit === "Stk" || bedarf === "Stk"
    ? `Geplant ist dieses Produkt in ${name(bedarf)}. Beutel in ${name(einheit)} zählen nur zum Bedarf, wenn beim Produkt das Gewicht pro Stück eingetragen ist (beim Einplanen). Sonst und auf der Packliste werden sie nicht abgezogen.`
    : `Geplant ist dieses Produkt in ${name(bedarf)}. Die Produktionsplanung rechnet 1 l = 1 kg (Annahme); auf der Packliste zählen Beutel in ${name(einheit)} nicht zum Bedarf in ${name(bedarf)}.`;
}

/** Zahl aus der Eingabe, mit Punkt oder Komma. */
const zahl = (text: string): number | null => {
  const t = text.trim().replace(",", ".");
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : null;
};

/**
 * Prüft die Eingabe und bildet die Argumente für etiketten_erstellen. Die Datenbank prüft dieselben Regeln nochmals.
 * Das Produktionsdatum geht immer mit, höchstens heute (eine Nachproduktion trägt den Tag, an dem sie produziert wird); das Verbrauchsdatum ist Pflicht, wenn die Haltbarkeit fehlt.
 * Der Koch ist Pflicht, sobald mindestens ein aktiver Koch erfasst ist.
 */
export function etikettEingabe(f: EtikettFormular, g: EtikettGrundlage, heute: string, koeche: Koch[] = []): EtikettArgumente | { fehler: string } {
  const anzahl = zahl(f.anzahl);
  if (anzahl === null || !Number.isInteger(anzahl) || anzahl < 1 || anzahl > 500) return { fehler: "Anzahl Beutel: eine ganze Zahl von 1 bis 500." };
  const menge = zahl(f.menge);
  if (menge === null || menge <= 0 || !/^\d+([.,]\d{1,3})?$/.test(f.menge.trim())) return { fehler: "Menge pro Beutel: eine Zahl über 0 mit höchstens 3 Stellen." };
  if (!ETIKETT_EINHEITEN.some((e) => e.value === f.einheit)) return { fehler: "Einheit: kg, Liter oder Stück." };
  if (f.einheit === "Stk" && !Number.isInteger(menge)) return { fehler: "Menge pro Beutel: bei Stück eine ganze Zahl." };
  if (koeche.length && !koeche.some((k) => k.id === f.koch_id)) return { fehler: "Bitte den Koch wählen." };
  if (!ISO.test(f.produziert_am)) return { fehler: "Produktionsdatum fehlt." };
  if (f.produziert_am > heute) return { fehler: `Produktionsdatum: heute (${formatDatum(heute)}) oder früher.` };
  const bis = f.verbrauchen_bis.trim();
  if (bis && !ISO.test(bis)) return { fehler: "Verbrauchen bis: ein gültiges Datum, oder leer." };
  if (!bis && g.haltbarkeit_tage === null) return { fehler: "Die Haltbarkeit fehlt in der Systemzuteilung: bitte «Verbrauchen bis» von Hand setzen." };
  if (bis && bis < f.produziert_am) return { fehler: "«Verbrauchen bis» liegt vor dem Produktionsdatum." };
  return {
    p_anzahl: anzahl,
    p_menge: menge,
    p_einheit: f.einheit,
    ...(koeche.length ? { p_koch: f.koch_id } : {}),
    p_produziert_am: f.produziert_am,
    ...(bis ? { p_verbrauchen_bis: bis } : {}),
  };
}

/**
 * Das Verbrauchsdatum für die Vorschau. Gerechnet hat es die Datenbank für den Tag in der Grundlage; ist das Produktionsdatum
 * im Formular (noch) ein anderes, sagt die Vorschau «+ n Tage» statt selbst zu rechnen.
 */
export function vorschauDatum(f: EtikettFormular, g: EtikettGrundlage): string {
  if (ISO.test(f.verbrauchen_bis)) return formatDatum(f.verbrauchen_bis);
  if (g.haltbarkeit_tage === null) return "[Datum]";
  if (f.produziert_am === g.produziert_am && g.haltbar_bis) return formatDatum(g.haltbar_bis);
  return `+ ${g.haltbarkeit_tage} Tage`;
}

/** Felder der Vorschau, in der Reihenfolge des Etiketts (wie etikett_beutel). Kein Anlass, keine Menülinie. */
export function vorschauFelder(v: EtikettVorschlag | null, f: EtikettFormular, koeche: Koch[] = []): { label: string; wert: string }[] {
  const menge = zahl(f.menge);
  return [
    { label: "Menge", wert: menge === null ? "[Menge]" : formatMenge(menge, f.einheit) },
    { label: "Produziert", wert: ISO.test(f.produziert_am) ? formatDatum(f.produziert_am) : "[Datum]" },
    { label: "Koch", wert: koeche.find((k) => k.id === f.koch_id)?.name ?? (koeche.length ? "[Koch]" : "–") },
    { label: "Lagerung", wert: v?.lagerung ?? "[Lagerung]" },
    { label: "Regeneration", wert: v?.regeneration ?? "–" },
    { label: "Allergene", wert: v?.allergene ?? "siehe Rezept" },
  ];
}

/** «Beutel 1 von 12»; ohne gültige Anzahl nur «Beutel». */
export function vorschauZaehler(f: EtikettFormular): string {
  const n = zahl(f.anzahl);
  return n !== null && Number.isInteger(n) && n >= 1 ? `Beutel 1 von ${n}` : "Beutel";
}

/** Ein Satz zum Stand des Vorschlags, über dem Formular. */
export function vorschlagHinweis(v: EtikettVorschlag | null): string {
  if (!v) return "Kein Vorschlag: Diese Zeile hat keinen Bedarf mit Welle. Anzahl und Menge von Hand.";
  const da = v.beutel_vorhanden ? ` Bereits ${v.beutel_vorhanden} Beutel, ${formatMenge(v.menge_vorhanden, v.einheit)} etikettiert.` : "";
  if (v.status === "gerechnet") return `Vorschlag: ${v.beutel} Beutel.${da}`;
  return `Kein Vorschlag (${v.status}). Anzahl und Menge von Hand.${da}`;
}

/** Herkunft der Haltbarkeit aus der View etikett_haltbarkeit (Migration 20261219084456). */
export type EtikettHaltbarkeit = Pick<Database["public"]["Views"]["etikett_haltbarkeit"]["Row"], "quelle" | "standard_kurz" | "herleitung" | "haltbarkeit_tage">;

/**
 * Kontrolle vor dem Druck: Hinweise, die einen unnötigen Druck vermeiden helfen. Sie warnen nur, gedruckt werden kann trotzdem.
 * - Die Haltbarkeit steht noch auf dem automatischen Standard der Herstellart (z. B. Frisch = 3 Tage, kein eigener Wert)
 *   und «Verbrauchen bis» ist nicht von Hand gesetzt: häufigster Grund für Nachdrucke.
 * - Es werden mehr Beutel angelegt, als laut Vorschlag noch fehlen (schon etikettierte Beutel).
 * - Die Einheit ist nicht die des Bedarfs: die Beutel zählen dann nicht oder nur teilweise dagegen.
 * - Nachproduktion mit dem früheren Datum: es gibt schon Beutel von einem früheren Tag, und die neuen tragen nicht das heutige Datum.
 */
export function kontrollHinweise(f: EtikettFormular, v: EtikettVorschlag | null, h: EtikettHaltbarkeit | null, t: EtikettTag | null = null, bedarf: string | null = v?.einheit ?? null): string[] {
  const hinweise: string[] = [];
  const einheit = einheitHinweis(f.einheit, bedarf);
  if (einheit) hinweise.push(einheit);
  if (t?.nachproduktion && ISO.test(f.produziert_am) && f.produziert_am < t.tag_vorschlag) {
    hinweise.push(
      `Diese Beutel bekommen das Produktionsdatum ${formatDatum(f.produziert_am)}, nicht das heutige. Das stimmt nur, wenn die Ware an diesem Tag produziert wurde; bei einer Nachproduktion «Heute» wählen.`,
    );
  }
  if (h?.standard_kurz && !ISO.test(f.verbrauchen_bis.trim())) {
    hinweise.push(
      `Die Haltbarkeit steht noch auf dem Standard von ${h.haltbarkeit_tage ?? 3} ${h.haltbarkeit_tage === 1 ? "Tag" : "Tagen"} (kein eigener Wert in der Systemzuteilung). Stimmt das für dieses Produkt? Sonst zuerst die Systemzuteilung korrigieren oder «Verbrauchen bis» von Hand setzen.`,
    );
  }
  const anzahl = zahl(f.anzahl);
  if (v?.status === "gerechnet" && v.beutel_vorhanden && anzahl !== null && v.beutel_rest !== null && anzahl > v.beutel_rest) {
    hinweise.push(
      v.beutel_rest <= 0
        ? `Für diese Zeile sind schon ${v.beutel_vorhanden} Beutel etikettiert, laut Vorschlag fehlt keiner mehr.`
        : `Für diese Zeile sind schon ${v.beutel_vorhanden} Beutel etikettiert, laut Vorschlag fehlen noch ${v.beutel_rest}. Mit ${anzahl} werden ${anzahl - v.beutel_rest} mehr gedruckt.`,
    );
  }
  return hinweise;
}

/** Woher «Verbrauchen bis» kommt, für die Kontrolle vor dem Druck. */
export function verbrauchenHerleitung(f: EtikettFormular, h: EtikettHaltbarkeit | null): string {
  if (ISO.test(f.verbrauchen_bis.trim())) return "von Hand gesetzt";
  return h?.herleitung ?? "[Haltbarkeit]";
}
