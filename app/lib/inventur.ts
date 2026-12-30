// Inventur in der Scan-App (29.12.2026): zählen pro Lagerort und Produkt. Soll, Differenz und Wert rechnet die Datenbank
// (inventur_beutel_stand, inventur_liste); hier steht, was an einem Ort zu zählen ist und was ohne Netz noch wartet.
import type { Database } from "./database.types";
import { formatZahl } from "./format";

type V = Database["public"]["Views"];
type T = Database["public"]["Tables"];
export type Inventur = T["inventur"]["Row"];
export type BeutelStand = V["inventur_beutel_stand"]["Row"];
export type Listenzeile = V["inventur_liste"]["Row"];
export type Zaehlung = Pick<T["inventur_zaehlung"]["Row"], "id" | "lagerort_id" | "produkt_id" | "artikel_id" | "bezeichnung" | "einheit" | "anzahl" | "inhalt" | "menge"> & { wartet?: boolean };
export type Artikel = Pick<T["artikel"]["Row"], "id" | "name" | "einheit" | "artikelnummer" | "lagerort_id">;

type Kopf = { id: string; inventur: string; zeit: string };
export type Auftrag = Kopf &
  (
    | { art: "beutel"; ort: string; produkt: string; bezeichnung: string; einheit: string; inhalt: number; anzahl: number; koch: string | null }
    | { art: "zukauf"; ort: string; artikel: string | null; bezeichnung: string; einheit: string; anzahl: number; inhalt: number; koch: string | null }
    | { art: "loeschen"; ziel: string }
    | { art: "scan"; seriennummer: string }
  );

const SPEICHER = "gamma.inventur.warteschlange";

/** Beutel: die neueste Zahl pro Ort, Produkt und Grösse ersetzt eine noch wartende. Alles andere hinten anstellen. */
export function einreihen(liste: Auftrag[], neu: Auftrag): Auftrag[] {
  if (neu.art !== "beutel") return [...liste, neu];
  const gleich = (a: Auftrag) =>
    a.art === "beutel" && a.inventur === neu.inventur && a.ort === neu.ort && a.produkt === neu.produkt && a.einheit === neu.einheit && a.inhalt === neu.inhalt;
  return [...liste.filter((a) => !gleich(a)), neu];
}

export function warteschlangeLesen(): Auftrag[] {
  try {
    const roh = JSON.parse(window.localStorage.getItem(SPEICHER) ?? "[]");
    return Array.isArray(roh) ? roh : [];
  } catch {
    return [];
  }
}

/** false, wenn das Gerät nicht speichern kann: dann bleibt die Zählung nur, solange die Seite offen ist. */
export function warteschlangeSchreiben(liste: Auftrag[]): boolean {
  try {
    if (liste.length) window.localStorage.setItem(SPEICHER, JSON.stringify(liste));
    else window.localStorage.removeItem(SPEICHER);
    return true;
  } catch {
    return false;
  }
}

/** Gespeicherte Zählungen mit den wartenden überlagert, damit die Liste ohne Netz stimmt. */
export function ueberlagern(zaehlungen: Zaehlung[], wartend: Auftrag[]): Zaehlung[] {
  let liste = [...zaehlungen];
  for (const a of wartend) {
    if (a.art === "loeschen") liste = liste.filter((z) => z.id !== a.ziel);
    if (a.art === "beutel") {
      liste = liste.filter((z) => !(z.produkt_id === a.produkt && z.lagerort_id === a.ort && z.einheit === a.einheit && z.inhalt === a.inhalt));
      liste.push({ id: a.id, lagerort_id: a.ort, produkt_id: a.produkt, artikel_id: null, bezeichnung: a.bezeichnung, einheit: a.einheit, anzahl: a.anzahl, inhalt: a.inhalt, menge: a.anzahl * a.inhalt, wartet: true });
    }
    if (a.art === "zukauf" && !liste.some((z) => z.id === a.id))
      liste.push({ id: a.id, lagerort_id: a.ort, produkt_id: null, artikel_id: a.artikel, bezeichnung: a.bezeichnung, einheit: a.einheit, anzahl: a.anzahl, inhalt: a.inhalt, menge: a.anzahl * a.inhalt, wartet: true });
  }
  return liste;
}

export type Position = {
  schluessel: string;
  produktId: string;
  code: string;
  produkt: string;
  einheit: string;
  inhalt: number;
  soll: number;
  /** An diesem Ort gezählt; null = noch nicht. */
  hier: number | null;
  /** An anderen Orten gezählt. */
  andere: number;
  /** Vorschlag für die Zählung hier: das Gezählte, sonst was im System noch fehlt. */
  erwartet: number;
  gescannt: number;
  abgelaufen: number;
  offen: boolean;
  wartet: boolean;
  zaehlungId: string | null;
};

const schluessel = (produkt: string | null, einheit: string | null, inhalt: number | null) => `${produkt}|${einheit}|${inhalt}`;

/** Beutel, die an einem Ort zu zählen sind: Produkte mit diesem Lagerort und alles, was hier gezählt ist. ort null = ohne Lagerort. */
export function positionen(stand: BeutelStand[], zaehlungen: Zaehlung[], ort: string | null): Position[] {
  const beutel = zaehlungen.filter((z) => z.produkt_id);
  const proTyp = new Map<string, Zaehlung[]>();
  for (const z of beutel) {
    const k = schluessel(z.produkt_id, z.einheit, z.inhalt);
    proTyp.set(k, [...(proTyp.get(k) ?? []), z]);
  }
  const aus: Position[] = [];
  const bekannt = new Set<string>();
  const dazu = (b: Partial<BeutelStand> & { produkt_id: string; einheit: string; inhalt: number }, name: string) => {
    const k = schluessel(b.produkt_id, b.einheit, b.inhalt);
    bekannt.add(k);
    const alle = proTyp.get(k) ?? [];
    const z = ort === null ? undefined : alle.find((x) => x.lagerort_id === ort);
    const gehoert = ort === null ? !b.lagerort_id && !alle.length : b.lagerort_id === ort;
    if (!gehoert && !z) return;
    const andere = alle.filter((x) => x !== z).reduce((s, x) => s + x.anzahl, 0);
    const soll = b.soll ?? 0;
    const rest = Math.max(soll - andere, 0);
    aus.push({
      schluessel: k, produktId: b.produkt_id, code: b.produkt_code ?? "", produkt: name, einheit: b.einheit, inhalt: b.inhalt, soll,
      hier: z ? z.anzahl : null, andere, erwartet: z ? z.anzahl : rest, gescannt: (b.sicher ?? 0) + (b.gefunden ?? 0), abgelaufen: b.abgelaufen ?? 0,
      offen: !z && rest > 0, wartet: !!z?.wartet, zaehlungId: z && !z.wartet ? z.id : null,
    });
  };
  for (const b of stand) if (b.produkt_id && b.einheit && b.inhalt !== null) dazu({ ...b, produkt_id: b.produkt_id, einheit: b.einheit, inhalt: b.inhalt }, b.produkt ?? "[Produkt]");
  // Ohne Netz neu gezählte Produkte, die die Datenbank noch nicht kennt.
  for (const [k, [z]] of proTyp) if (!bekannt.has(k) && z.produkt_id) dazu({ produkt_id: z.produkt_id, einheit: z.einheit, inhalt: z.inhalt }, z.bezeichnung);
  return aus.sort((a, b) => a.produkt.localeCompare(b.produkt, "de-CH") || a.inhalt - b.inhalt);
}

export const fortschritt = (p: Position[]) => ({ gezaehlt: p.filter((x) => !x.offen).length, total: p.length });

/** Eingetippte Zahl mit Punkt oder Komma, 0 oder mehr; sonst null. */
export function zahlLesen(text: string): number | null {
  const t = text.trim().replace(/[’']/g, "").replace(",", ".");
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : null;
}
/** Anzahl Beutel: nur ganze Zahlen bis 5000, wie die Datenbank. */
export function anzahlLesen(text: string): number | null {
  const n = zahlLesen(text);
  return n !== null && Number.isInteger(n) && n <= 5000 ? n : null;
}

/** «1 Position», «3 Positionen». */
export const anz = (n: number, eins: string, mehr: string) => `${formatZahl(n)} ${n === 1 ? eins : mehr}`;

export type Abschluss = {
  weniger: BeutelStand[]; mehr: BeutelStand[]; gefunden: BeutelStand[]; abgelaufen: BeutelStand[]; unvollstaendig: BeutelStand[]; nichtGezaehlt: BeutelStand[]; groesse: BeutelStand[]; bewegt: BeutelStand[]; stimmt: number;
};
export function abschluss(stand: BeutelStand[]): Abschluss {
  const gezaehlt = stand.filter((b) => b.gezaehlt !== null);
  return {
    weniger: stand.filter((b) => b.status === "weniger"),
    mehr: gezaehlt.filter((b) => (b.ohne_etikett ?? 0) > 0),
    gefunden: stand.filter((b) => (b.gefunden ?? 0) > 0),
    abgelaufen: gezaehlt.filter((b) => (b.abgelaufen ?? 0) > 0 && b.status !== "unvollstaendig"),
    unvollstaendig: stand.filter((b) => b.status === "unvollstaendig"),
    nichtGezaehlt: stand.filter((b) => b.status === "nicht_gezaehlt"),
    groesse: stand.filter((b) => b.groesse_pruefen),
    bewegt: gezaehlt.filter((b) => b.bewegt),
    stimmt: stand.filter((b) => b.status === "stimmt").length,
  };
}

/** Wer zählt: gilt auf diesem Gerät bis am Abend, wie das Kürzel auf «Heute». */
const KOCH = "gamma.inventur.koch";
export function kochLesen(heute: string): string {
  try {
    const g = JSON.parse(window.localStorage.getItem(KOCH) ?? "null") as { id?: string; tag?: string } | null;
    return g?.tag === heute && typeof g.id === "string" ? g.id : "";
  } catch {
    return "";
  }
}
export function kochMerken(id: string, heute: string) {
  try {
    window.localStorage.setItem(KOCH, JSON.stringify({ id, tag: heute }));
  } catch {
    // Ohne Speicher gilt die Wahl bis zum Neuladen.
  }
}
