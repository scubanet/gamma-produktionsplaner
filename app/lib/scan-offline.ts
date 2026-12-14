// Scannen ohne Netz (Scan-App S5). Regel aus der Spezifikation, Abschnitt «Ohne Netz»:
// Packliste und Lagerbestand des Spiels werden beim Öffnen geladen (Vorrat). Fällt das Netz aus, prüft die Seite einen
// Scan vorläufig gegen diesen Vorrat, legt ihn in die Warteschlange (IndexedDB) und sendet ihn später mit dem echten
// Zeitpunkt. Massgebend bleibt das Ergebnis der Datenbank; was sie anders sieht, steht danach als «zu klären».
// Was die vorläufige Prüfung rot meldet, wird nicht gebucht und nicht gesendet: der Beutel kommt wieder aus der Kiste.
import { istGemischt, kisteTitel, type ScanAntwort } from "./packliste";

export type ScanStufe = "packen" | "verladen" | "angekommen" | "kontrolle";
export type KistenStufe = "verladen" | "angekommen" | "kontrolle";

export type ScanInhalt = { art: "einpacken"; seriennummer: string; kiste: string } | { art: "kiste"; code: string; stufe: KistenStufe };
export type OffenerScan = { id: string; service: string; zeitpunkt: string; fehler?: string } & ScanInhalt;

/**
 * gebinde_art «kuehlbox», «rollwagen», ein Beipack oder gemischt (IFCO auf «gemischt»): nicht sortenrein, die Prüfung «anderes Produkt» entfällt (wie in
 * der Datenbank). «palette»: nimmt keine Beutel. traeger: Rollwagen oder Palette; auf_traeger: Code des Ladungsträgers,
 * auf dem die Kiste steht.
 */
export type VorratKiste = {
  code: string; laufnummer: number; zustand: string; produkt_id: string | null; produkt: string | null; beutel: number; gebinde_art?: string | null;
  traeger?: boolean; auf_traeger?: string | null; beipack_zu_code?: string | null; kontrolliert?: boolean; gemischt?: boolean;
};
/**
 * Ein Beutel im Lager oder in einer Kiste. Für die FIFO-Warnung: charge (id), bis (Verbrauchen-bis, auch ein neues nach dem
 * Auftauen), produziert (Produktionstag der Charge), anlass (Charge für einen bestimmten Anlass produziert, sonst null).
 */
export type VorratBeutel = {
  seriennummer: string; zustand: string; kiste: string | null; produkt_id: string; produkt: string;
  charge?: string | null; bis?: string | null; produziert?: string | null; anlass?: string | null;
};
/**
 * Stand des Spiels beim Öffnen: seine Kisten, die Produkte im Soll und alle Beutel im Lager oder in einer Kiste.
 * datum und anlass: Datum und Anlass des Services (für die FIFO-Warnung).
 */
export type Vorrat = { kisten: VorratKiste[]; soll: string[]; beutel: VorratBeutel[]; datum?: string | null; anlass?: string | null };

export type Vorpruefung = ScanAntwort & { buchen: boolean };

const antwort = (farbe: ScanAntwort["farbe"], ergebnis: string, meldung: string, buchen: boolean): Vorpruefung => ({ farbe, ergebnis, meldung, buchen });
const WARTET = " Noch nicht gesendet.";

const tagText = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;

/**
 * FIFO (wie beutel_einpacken in der Datenbank, Migration 20261214150000): ältere Beutel desselben Produkts, die frei im Lager
 * liegen. Älter heisst früheres Verbrauchen-bis, bei gleichem Datum früher produziert. Zählen nicht: Beutel derselben Charge,
 * Beutel einer Charge für einen anderen Anlass, Beutel, die vor dem Service ablaufen, und Beutel, die ohne Netz schon in eine
 * Kiste gescannt sind. Ergebnis: der älteste zuerst.
 */
export function aeltereBeutel(vorrat: Vorrat, offen: OffenerScan[], beutel: VorratBeutel, heute: string): VorratBeutel[] {
  if (!beutel.bis) return [];
  const bis = beutel.bis;
  const gepackt = new Set(offen.filter((s) => s.art === "einpacken").map((s) => (s as { seriennummer: string }).seriennummer));
  const ab = vorrat.datum && vorrat.datum > heute ? vorrat.datum : heute;
  return vorrat.beutel
    .filter((b) =>
      b.produkt_id === beutel.produkt_id && b.zustand === "im_lager" && b.seriennummer !== beutel.seriennummer && !gepackt.has(b.seriennummer)
      && (!b.charge || b.charge !== beutel.charge) && (!b.anlass || b.anlass === vorrat.anlass)
      && !!b.bis && b.bis >= ab
      && (b.bis < bis || (b.bis === bis && !!b.produziert && !!beutel.produziert && b.produziert < beutel.produziert)))
    .sort((x, y) => (x.bis as string).localeCompare(y.bis as string) || (x.produziert ?? "").localeCompare(y.produziert ?? "") || x.seriennummer.localeCompare(y.seriennummer));
}

/** Text der FIFO-Warnung, gleich wie in der Datenbank. */
export function fifoText(aeltere: VorratBeutel[], beutel: VorratBeutel): string {
  const a = aeltere[0];
  const wer = aeltere.length > 1 ? `${aeltere.length} ältere Beutel im Lager, der älteste ` : "Älterer Beutel im Lager: ";
  return `${wer}${a.seriennummer}, verbrauchen bis ${tagText(a.bis as string)} (dieser bis ${tagText(beutel.bis as string)}).`;
}

/** Heutiges Datum in Zürich als JJJJ-MM-TT. */
export const heuteZuerich = (jetzt = new Date()) => jetzt.toLocaleDateString("sv-SE", { timeZone: "Europe/Zurich" });

/**
 * Vorläufige Prüfung eines Beutels, der ohne Netz in eine Kiste gescannt wird. offen: Scans, die noch nicht gesendet sind.
 * bestaetigt: «Trotzdem einpacken» nach der FIFO-Warnung. heute: JJJJ-MM-TT (für Tests).
 */
export function beutelVorpruefen(vorrat: Vorrat, offen: OffenerScan[], seriennummer: string, kisteCode: string, bestaetigt = false, heute = heuteZuerich()): Vorpruefung {
  const kiste = vorrat.kisten.find((k) => k.code === kisteCode);
  if (!kiste) return antwort("rot", "unbekannt", "Unbekannte Kiste.", false);
  if (kiste.zustand !== "offen") return antwort("rot", "kiste_nicht_offen", "Kiste ist schon verladen.", false);
  if (kiste.gebinde_art === "palette") return antwort("rot", "palette", "Auf eine Palette kommen nur Kisten: zuerst in eine Kiste packen.", false);
  const wartend = offen.filter((s) => s.art === "einpacken");
  if (wartend.some((s) => s.seriennummer === seriennummer && s.kiste === kisteCode)) return antwort("gelb", "schon_in_kiste", "Beutel ist schon in dieser Kiste, schon gezählt.", false);
  if (wartend.some((s) => s.seriennummer === seriennummer)) return antwort("rot", "andere_kiste", "Beutel ist schon in eine andere Kiste gescannt.", false);
  const beutel = vorrat.beutel.find((b) => b.seriennummer === seriennummer);
  // Das Gerät kennt den Beutel nicht (z.B. erst nach dem Öffnen etikettiert): einbuchen, die Datenbank prüft beim Abgleich.
  if (!beutel) return antwort("gelb", "unbekannt_vorlaeufig", `Beutel wird beim Abgleich geprüft.${WARTET}`, true);
  if (beutel.kiste === kisteCode) return antwort("gelb", "schon_in_kiste", "Beutel ist schon in dieser Kiste, schon gezählt.", false);
  if (beutel.kiste) return antwort("rot", "andere_kiste", `Beutel ist in einer anderen Kiste (${beutel.kiste}).`, false);
  // Produkt der Kiste: aus dem Vorrat oder aus dem ersten Beutel, der ohne Netz hineingescannt wurde. Eine Kühlbox hat keines.
  const erster = wartend.find((s) => s.kiste === kisteCode);
  const inKiste = kiste.produkt_id ?? (erster ? vorrat.beutel.find((b) => b.seriennummer === erster.seriennummer)?.produkt_id ?? null : null);
  if (!istGemischt(kiste) && inKiste && inKiste !== beutel.produkt_id) return antwort("rot", "anderes_produkt", `Anderes Produkt als in der Kiste (${kiste.produkt ?? "siehe Kiste"}).`, false);
  // FIFO: gelb mit «Trotzdem einpacken», sperrt nicht. Bestätigt, geht es weiter wie ohne Warnung.
  if (!bestaetigt) {
    const aeltere = aeltereBeutel(vorrat, offen, beutel, heute);
    if (aeltere.length) return { ...antwort("gelb", "aelterer_beutel", `${fifoText(aeltere, beutel)} Trotzdem einpacken?`, false), bestaetigung: true };
  }
  if (!vorrat.soll.includes(beutel.produkt_id)) return antwort("gelb", "nicht_im_bedarf", `${beutel.produkt} steht nicht im Bedarf: wird beim Abgleich geklärt.${WARTET}`, true);
  return antwort("gruen", "ok", `${beutel.produkt} eingepackt.${WARTET}`, true);
}

const NACH: Record<"verladen" | "angekommen", string[]> = { verladen: ["verladen", "angekommen", "abgeschlossen"], angekommen: ["angekommen", "abgeschlossen"] };
const STUFE_WORT: Record<KistenStufe, string> = { verladen: "verladen", angekommen: "angekommen", kontrolle: "kontrolliert" };

/** Vorläufige Prüfung einer Kiste, eines Rollwagens oder einer Palette beim Verladen, bei der Ankunft oder der Kontrolle ohne Netz. */
export function kisteVorpruefen(vorrat: Vorrat, offen: OffenerScan[], code: string, stufe: KistenStufe): Vorpruefung {
  if (offen.some((s) => s.art === "kiste" && s.code === code && s.stufe === stufe)) return antwort("rot", "schon_gescannt", "Kiste ist schon gescannt.", false);
  const kiste = vorrat.kisten.find((k) => k.code === code);
  // Nicht im Vorrat: anderes Spiel oder nach dem Öffnen angelegt. Speichern; die Datenbank entscheidet.
  if (!kiste) return antwort("gelb", "unbekannt_vorlaeufig", `Kiste wird beim Abgleich geprüft.${WARTET}`, true);
  if (kiste.zustand === "abgeschlossen" || kiste.zustand === "aufgeloest") return antwort("rot", "kiste_nicht_offen", "Kiste ist abgeschlossen oder aufgelöst.", false);
  const titel = kisteTitel(kiste);
  if (stufe === "kontrolle") {
    if (kiste.traeger) return antwort("rot", "traeger_kontrolle", `Bei der Kontrolle wird jede Kiste einzeln gescannt, nicht ${titel}.`, false);
    if (kiste.kontrolliert) return antwort("rot", "schon_gescannt", `${titel} ist schon kontrolliert.`, false);
  } else if (NACH[stufe].includes(kiste.zustand)) return antwort("rot", "schon_gescannt", `${titel} ist schon gescannt.`, false);
  const mit = kiste.traeger && stufe !== "kontrolle" ? vorrat.kisten.filter((k) => k.auf_traeger === code && k.zustand !== "aufgeloest").length : 0;
  return antwort("gruen", "ok", `${titel} ${STUFE_WORT[stufe]}${mit ? ` mit ${mit} ${mit === 1 ? "Kiste" : "Kisten"}` : ""}.${WARTET}`, true);
}

/**
 * Was in dieser Stufe noch fehlt (ohne aufgelöste), gescannte ohne Netz eingerechnet. Eine Kiste auf einem
 * Ladungsträger gilt als gescannt, sobald der Ladungsträger gescannt ist. Bei der Kontrolle zählen nur Kisten.
 */
export function kistenOffen(vorrat: Vorrat, offen: OffenerScan[], stufe: KistenStufe): VorratKiste[] {
  const gescannt = new Set(offen.filter((s) => s.art === "kiste" && s.stufe === stufe).map((s) => (s as { code: string }).code));
  if (stufe === "kontrolle") return vorrat.kisten.filter((k) => k.zustand !== "aufgeloest" && !k.traeger && !k.kontrolliert && !gescannt.has(k.code));
  return vorrat.kisten.filter((k) => k.zustand !== "aufgeloest" && !NACH[stufe].includes(k.zustand) && !gescannt.has(k.code) && !(k.auf_traeger && gescannt.has(k.auf_traeger)));
}

/**
 * Antwort der Datenbank auf einen nachgesendeten Scan: null, wenn er erledigt ist (gebucht, oder schon gebucht), sonst die
 * Meldung, mit der er auf dem Gerät stehen bleibt. Ein Scan, den die Datenbank nicht bucht, darf nicht still verschwinden:
 * der Beutel liegt vielleicht in der Kiste, steht aber nicht in der Packliste.
 */
export function nachgesendet(scan: ScanInhalt, a: ScanAntwort & { zaehlt?: boolean }): string | null {
  if (scan.art === "einpacken") return a.eingepackt || a.ergebnis === "schon_in_kiste" ? null : a.meldung;
  return a.zaehlt || a.ergebnis === "schon_gescannt" ? null : a.meldung;
}

/** «3 Scans noch nicht gesendet», mit dem Hinweis auf Scans, die die Datenbank abgelehnt hat. */
export function wartetText(offen: OffenerScan[]): string {
  if (!offen.length) return "";
  const fehler = offen.filter((s) => s.fehler).length;
  return `${offen.length} ${offen.length === 1 ? "Scan" : "Scans"} noch nicht gesendet${fehler ? `, davon ${fehler} mit Fehler` : ""}`;
}

/** Derselbe Code innert kurzer Zeit gilt als derselbe Scan (die Kamera liest ein Etikett mehrmals pro Sekunde). */
export const WIEDERHOLT_MS = 3000;
export function istWiederholung(letzter: { text: string; zeit: number } | null, text: string, jetzt: number): boolean {
  return !!letzter && letzter.text === text && jetzt - letzter.zeit < WIEDERHOLT_MS;
}

// Warteschlange im Browser. Ohne IndexedDB (privates Fenster) bleibt sie im Speicher der Seite.
const DB = "planer-scan";
const LAGER = "offen";
let imSpeicher: OffenerScan[] | null = null;

function oeffnen(): Promise<IDBDatabase> {
  return new Promise((ok, nein) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(LAGER, { keyPath: "id" });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => nein(r.error);
  });
}

async function mitLager<T>(modus: IDBTransactionMode, tun: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await oeffnen();
  try {
    return await new Promise<T>((ok, nein) => {
      const t = db.transaction(LAGER, modus);
      const r = tun(t.objectStore(LAGER));
      t.oncomplete = () => ok(r.result);
      t.onerror = () => nein(t.error);
      t.onabort = () => nein(t.error);
    });
  } finally {
    db.close();
  }
}

export async function offeneLesen(): Promise<OffenerScan[]> {
  if (imSpeicher) return imSpeicher;
  try {
    const alle = await mitLager<OffenerScan[]>("readonly", (s) => s.getAll());
    return alle.sort((a, b) => a.zeitpunkt.localeCompare(b.zeitpunkt));
  } catch {
    imSpeicher = [];
    return imSpeicher;
  }
}

export async function offenSpeichern(scan: OffenerScan): Promise<void> {
  if (imSpeicher) {
    imSpeicher = [...imSpeicher.filter((s) => s.id !== scan.id), scan];
    return;
  }
  try {
    await mitLager("readwrite", (s) => s.put(scan));
  } catch {
    imSpeicher = [scan];
  }
}

export async function offenLoeschen(id: string): Promise<void> {
  if (imSpeicher) {
    imSpeicher = imSpeicher.filter((s) => s.id !== id);
    return;
  }
  await mitLager("readwrite", (s) => s.delete(id));
}
