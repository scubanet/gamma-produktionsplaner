// Import von Anlässen aus Bp Event (Bankettprofi): MEP-Sheet (Küchenblatt) und Auftragsbestätigung als PDF.
// Entscheid Dominik 05.12.2026: feste Leseregeln für diese zwei Formulare, keine KI. Das PDF wird im Browser gelesen
// (pdf.js, components/anlass/PdfImport.tsx); hier stehen nur reine Funktionen: Textstücke → Zeilen → Anlass-Entwurf.
// Der Entwurf ist ein Vorschlag: Der Planer prüft ihn im Dialog, bevor anlass_importieren ihn anlegt.

import { aehnlichkeit } from "./aehnlichkeit";
import { bestandteile, type Bestandteil, type KomponenteEintrag } from "./komponenten-abgleich";

/** Textstück aus pdf.js: Text, linke untere Ecke (x, y) und Breite in PDF-Punkten. */
export type PdfStueck = { str: string; x: number; y: number; w: number };
/** Zeile mit Einzug (x des ersten Stücks) und Spalten (durch grössere Abstände getrennt). */
export type Zeile = { x: number; spalten: string[] };

export type BpGericht = { rubrik: string; name: string; beschreibung: string; geschirr: string };
export type BpEntwurf = {
  format: "mep" | "auftrag";
  name: string;
  datum: string;
  gaeste: number | null;
  kunde: string;
  ort: string;
  bemerkung: string;
  gerichte: BpGericht[];
  /** Personalessen aus dem MEP-Sheet, z.B. «Sandwich für 7 Personen». */
  personalessen: { text: string; personen: number | null } | null;
  /** Kopf-Felder der Mep-Liste (nur MEP-Sheet; leer = nicht im Blatt). */
  mep: BpMepKopf;
};

export type BpMepKopf = {
  abfahrt: string;
  eintreffen: string;
  ablauf: string;
  koeche: string;
  kuechenleitung: string;
  allergien: string;
  personalessen: string;
  wichtig: string;
};
const MEP_LEER: BpMepKopf = { abfahrt: "", eintreffen: "", ablauf: "", koeche: "", kuechenleitung: "", allergien: "", personalessen: "", wichtig: "" };

const ABLAUF = /^(ap[ée]ro|dinner|lunch|brunch|start|schluss|service|essen|mittag|abend|beginn|cocktail|buffet|dessert|flying)/i;

/** Feld aus dem Kopf des MEP-Sheets («Abfahrt: 15:45 Uhr») in die Mep-Kopf-Felder; gibt das Feld zurück, wenn erkannt. */
function mepFeld(spalte: string, mep: BpMepKopf): keyof BpMepKopf | null {
  const m = /^([^:]{2,40}):\s*(.*)$/.exec(spalte.trim());
  if (!m) return null;
  const label = m[1].trim();
  const wert = m[2].trim().replace(/\s*Uhr$/i, "");
  if (!wert) return null;
  const setz = (f: keyof BpMepKopf, v = wert) => {
    mep[f] = [mep[f], v].filter(Boolean).join(f === "ablauf" ? " · " : "; ");
    return f;
  };
  if (/^abfahrt/i.test(label)) return setz("abfahrt");
  if (/^(eintreffen|ankunft)/i.test(label)) return setz("eintreffen");
  if (/^k[öo]che/i.test(label)) return setz("koeche");
  if (/^k[üu]chenleitung/i.test(label)) return setz("kuechenleitung");
  if (/^allergi/i.test(label)) return setz("allergien");
  if (/^wichtig/i.test(label)) return setz("wichtig");
  if (ABLAUF.test(label)) return setz("ablauf", `${label} ${wert}`);
  return null;
}

const FUSS = /^(Druckdatum\b|Seite \d+ \/ \d+|BÖSCH 43|ZUG@GAMMACATERING|.*AUFTRAGSBESTÄTIGUNG \| SEITE)/i;

/** Stücke einer Seite zu Zeilen: gleiche Höhe = gleiche Zeile; Abstand über 6 Punkte oder ein breites Leerzeichen = neue Spalte. */
export function zeilenAus(seiten: PdfStueck[][]): Zeile[] {
  const out: Zeile[] = [];
  for (const stuecke of seiten) {
    const reihen: PdfStueck[][] = [];
    for (const s of [...stuecke].sort((a, b) => b.y - a.y || a.x - b.x)) {
      const r = reihen.find((x) => Math.abs(x[0].y - s.y) <= 1.5);
      if (r) r.push(s);
      else reihen.push([s]);
    }
    for (const r of reihen) {
      r.sort((a, b) => a.x - b.x);
      const spalten: string[] = [];
      let akt = "";
      let ende: number | null = null;
      let x: number | null = null;
      for (const s of r) {
        const leer = s.str.trim() === "";
        if (leer) {
          if (s.w > 4 && akt.trim()) {
            spalten.push(akt.trim());
            akt = "";
          }
          ende = s.x + s.w;
          continue;
        }
        if (x === null) x = s.x;
        if (ende !== null && s.x - ende > 6 && akt.trim()) {
          spalten.push(akt.trim());
          akt = "";
        } else if (ende !== null && s.x - ende > 1.5 && akt) {
          akt += " ";
        }
        akt += s.str;
        ende = s.x + s.w;
      }
      if (akt.trim()) spalten.push(akt.trim());
      const text = spalten.join(" ");
      if (spalten.length && x !== null && !FUSS.test(text) && !FUSS.test(spalten[spalten.length - 1])) out.push({ x, spalten });
    }
  }
  return out;
}

const MONATE = ["januar", "februar", "märz", "april", "mai", "juni", "juli", "august", "september", "oktober", "november", "dezember"];
const DATUM_LANG = /(Montag|Dienstag|Mittwoch|Donnerstag|Freitag|Samstag|Sonntag),?\s*(\d{1,2})\.\s*(Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)\s+(\d{4})/i;

/** «Dienstag, 8. Dezember 2026» → «2026-12-08»; sonst leer. */
export function datumAus(text: string): string {
  const m = DATUM_LANG.exec(text);
  if (!m) return "";
  const monat = MONATE.indexOf(m[3].toLocaleLowerCase("de-CH")) + 1;
  return `${m[4]}-${String(monat).padStart(2, "0")}-${m[2].padStart(2, "0")}`;
}

/** Titel des MEP-Sheets ohne Datum und Unterstriche: «Gut Altstad_ Adventsapéro_ Meggen_ 8.12.26» → «Gut Altstad Adventsapéro Meggen». */
export function titelAus(text: string): string {
  const i = text.search(DATUM_LANG);
  return (i >= 0 ? text.slice(0, i) : text)
    .replace(/_/g, " ")
    .replace(/\b\d{1,2}\.\d{1,2}\.\d{2,4}\b/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s,–-]+|[\s,–-]+$/g, "");
}

const zahl = (t: string): number | null => {
  const m = /(\d+)/.exec(t);
  return m ? Number(m[1]) : null;
};
const text = (z: Zeile) => z.spalten.join(" ");
const istGericht = (z: Zeile) => z.spalten.some((s) => s.startsWith("|"));
/** Text nach dem senkrechten Strich (Spalte «Gericht» im MEP-Sheet), ohne Zeilen «Sauce: Garnitur:». */
function gerichtText(z: Zeile): { inhalt: string; geschirr: string; ende: boolean } {
  const i = z.spalten.findIndex((s) => s.startsWith("|"));
  const rest = z.spalten.slice(i).join(" ").replace(/^\|\s*/, "").trim();
  const ende = /^Sauce:/.test(rest) || z.spalten.slice(i + 1).some((s) => /^Sauce:/.test(s));
  return { inhalt: ende ? "" : rest, geschirr: z.spalten.slice(0, i).join(" ").trim(), ende };
}

export function lesen(zeilen: Zeile[]): BpEntwurf | { fehler: string } {
  const alles = zeilen.map(text).join("\n");
  if (/IHRE UND UNSERE FAKTEN|Art des Anlasses/i.test(alles)) return auftragLesen(zeilen);
  if (/Anzahl Gäste/i.test(alles) && zeilen.some(istGericht)) return mepLesen(zeilen);
  return { fehler: "Das PDF sieht nicht wie ein MEP-Sheet oder eine Auftragsbestätigung aus Bp Event aus. Bitte den Anlass von Hand erfassen." };
}

function mepLesen(zeilen: Zeile[]): BpEntwurf {
  const titelZeile = zeilen.find((z) => DATUM_LANG.test(text(z))) ?? zeilen[0];
  const kopf: string[] = [];
  let ort = "";
  let gaeste: number | null = null;
  let personalessen: BpEntwurf["personalessen"] = null;
  const mep: BpMepKopf = { ...MEP_LEER };
  let letztesFeld: keyof BpMepKopf | null = null;
  const gerichte: BpGericht[] = [];
  const notizen: string[] = [];
  let rubrik = "";
  let akt: BpGericht | null = null;
  let imKopf = true;
  let nachOrt = false;

  for (let i = 0; i < zeilen.length; i++) {
    const z = zeilen[i];
    const t = text(z);
    if (z === titelZeile) continue;
    if (istGericht(z)) {
      imKopf = false;
      nachOrt = false;
      const g = gerichtText(z);
      if (g.ende) {
        akt = null;
        continue;
      }
      if (!akt) {
        if (!g.inhalt) continue;
        akt = { rubrik, name: g.inhalt, beschreibung: "", geschirr: g.geschirr };
        gerichte.push(akt);
      } else {
        if (g.inhalt) akt.beschreibung = [akt.beschreibung, g.inhalt].filter(Boolean).join(" ");
        if (g.geschirr) akt.geschirr = [akt.geschirr, g.geschirr].filter(Boolean).join(", ");
      }
      continue;
    }
    akt = null;
    if (/^Ort:/i.test(t)) {
      ort = t.replace(/^Ort:\s*/i, "").trim();
      nachOrt = true;
      continue;
    }
    // Weitere Adresszeilen stehen eingerückt unter «Ort:»; die erste Zeile genügt.
    if (nachOrt && z.x > 60) continue;
    nachOrt = false;
    if (/^Anzahl Gäste/i.test(t)) {
      gaeste = zahl(t.replace(/^Anzahl Gäste:?/i, ""));
      continue;
    }
    if (/^Zeiten$/i.test(t)) continue;
    const pe = /^Pe?r?sonal\s?essen:?\s*(.*)$/i.exec(t);
    if (pe) {
      const inhalt = pe[1].replace(/^bitte\s+/i, "").trim();
      if (inhalt) personalessen = { text: inhalt, personen: zahl(/(\d+)\s*(pax|pers|x\b)/i.exec(inhalt)?.[1] ?? "") };
      if (inhalt) mep.personalessen = inhalt;
      kopf.push(`Personalessen: ${inhalt || "–"}`);
      continue;
    }
    // Rubrik, wenn als nächstes (ohne «Präsentationsart») ein Gericht folgt; Hinweise mit «!» bleiben Notiz.
    let j = i + 1;
    while (j < zeilen.length && /^Präsentationsart/i.test(text(zeilen[j]))) j++;
    const rubrikZeile = j < zeilen.length && istGericht(zeilen[j]) && t.length <= 80 && !t.includes("!") && !/^Präsentationsart/i.test(t);
    if (rubrikZeile) {
      rubrik = t;
      imKopf = false;
      continue;
    }
    if (imKopf) {
      // Mep-Kopf: «Abfahrt: …», «Küchenleitung: …»; eingerückte Folgezeile gehört zum Feld davor (z.B. «WICHTIG:»).
      if (letztesFeld && z.x > 60 && z.spalten.length === 1 && !z.spalten[0].includes(":")) {
        mep[letztesFeld] = `${mep[letztesFeld]} ${z.spalten[0].trim()}`.trim();
      } else {
        letztesFeld = null;
        for (const sp of z.spalten) letztesFeld = mepFeld(sp, mep) ?? letztesFeld;
        // «WICHTIG:» mit dem Text in der nächsten Spalte.
        if (z.spalten.length >= 2 && /^wichtig:?$/i.test(z.spalten[0].trim())) {
          mep.wichtig = [mep.wichtig, z.spalten.slice(1).join(" ").trim()].filter(Boolean).join("; ");
          letztesFeld = "wichtig";
        }
      }
      // Leere Felder wie «Allergien:» weglassen.
      const teile = z.spalten.filter((s) => !/^[^:]{1,30}:$/.test(s.trim()));
      if (teile.length) kopf.push(teile.join(", "));
      continue;
    }
    notizen.push(t);
  }

  // Kopfzeilen bis zur ersten Rubrik sind ebenfalls Hinweise (z.B. «Wir rechnen mit 11 Fingerfood pro Gast»).
  const bemerkung = [...new Set(["Aus MEP-Sheet (Bp Event)", ...kopf, ...notizen])].join("; ");
  return {
    format: "mep",
    name: titelAus(text(titelZeile)),
    datum: datumAus(text(titelZeile)),
    gaeste,
    kunde: "",
    ort,
    bemerkung,
    gerichte,
    personalessen,
    mep,
  };
}

/** Blöcke einer Auftragsbestätigung mit Spalte «Einheit», die keine Speisen sind. Alles andere gilt als Speiseblock. */
const KEINE_SPEISEN = /getr[äa]nk|infrastruktur|\bteam\b|personal|pauschale|transport|logistik|mobiliar|technik|dekoration|raumgestaltung|inszenierung|design|tischwäsche|floristik|geschirr|equipment|\bbar\b|kalkulation/i;
/** Zwischentitel im Speiseblock («Cocktailspeisen», «Kleine Hauptgänge ab Livestation»), keine Gerichte. */
const ZWISCHENTITEL = /^(cocktailspeisen|vorspeisen?|zwischengang|suppen?|salate?|(kleine )?hauptg[aä]nge?|beilagen|desserts?|süsse delikatessen|süsses gebäck|snacks|auf den tischen|getränke|amuse[ -]bouche|spätspeise|vegetarisch|mediencatering|sportlerverpflegung|suppe als zwischengang)( (ab|vor|nach|während|verteilt|buffet)\b.*| \(.*\)| \d.*)?$/i;
/** Hinweise im Speiseblock, die weder Gericht noch Titel sind. */
const HINWEIS = /^(wir rechnen|unsere menu|serviceart|lieferung am|total aufwand|preis pro|für die |\((auch|inkl) |gammacatering\b)/i;
const PREIS = /(\d[\d’']*\.\d{2}|Option|offeriert|vorhanden|durch Kunde|In Pauschale|Sponsoring|auf Anfrage)\s*[​​]*$/;

function auftragLesen(zeilen: Zeile[]): BpEntwurf {
  const feld = (label: RegExp): { wert: string; i: number } | null => {
    const i = zeilen.findIndex((z) => label.test(z.spalten[0] ?? ""));
    return i < 0 ? null : { wert: zeilen[i].spalten.slice(1).join(" ").trim(), i };
  };
  // Mehrzeilige Felder (Ort, Kunde): eingerückte Zeilen ohne Beschriftung direkt darunter.
  const folgezeilen = (i: number) => {
    const out: string[] = [];
    const x0 = zeilen[i].x;
    for (let j = i + 1; j < zeilen.length && zeilen[j].x > x0 + 40 && zeilen[j].spalten.length === 1; j++) out.push(zeilen[j].spalten[0]);
    return out;
  };
  const art = feld(/^Art des Anlasses$/i);
  const datum = feld(/^Datum$/i);
  const zeit = feld(/^Zeit$/i);
  const ort = feld(/^Ort$/i);
  const gaeste = feld(/^Anzahl Gäste$/i);
  const kunde = feld(/^Kunde$/i);

  const gerichte: BpGericht[] = [];
  let rubrik = "";
  let block = "";
  let blockX = 0;
  let akt: BpGericht | null = null;
  let offen = "";
  for (const z of zeilen) {
    const erste = z.spalten[0] ?? "";
    // Kopf eines Blocks: Titel mit den Spalten Einheit, Anzahl, Preis («GALA FLYING DINNER», «Menu Freitag (22.01.2027)»).
    if (z.spalten.some((s) => /^Einheit$/i.test(s)) || /^TEAM$/i.test(erste)) {
      block = KEINE_SPEISEN.test(erste) ? "" : erste;
      blockX = z.x;
      rubrik = block;
      akt = null;
      offen = "";
      continue;
    }
    if (!block) continue;
    // Seitentitel in der Mitte («Menu Samstag» über dem nächsten Block).
    if (z.spalten.length === 1 && z.x > blockX + 90) continue;
    if (/^(Geschätzter|Total) Aufwand/i.test(erste)) {
      block = "";
      continue;
    }
    let t = (offen ? `${offen} ` : "") + (PREIS.test(text(z)) ? erste : text(z));
    offen = "";
    t = t.replace(/[​]/g, "").trim();
    if (!t || HINWEIS.test(t)) continue;
    if (ZWISCHENTITEL.test(t)) {
      rubrik = t;
      akt = null;
      continue;
    }
    // Getränke im Speiseblock (z.B. am Buffet für Sportler) gehören nicht ins Menü.
    if (/^getränke/i.test(rubrik)) continue;
    if (/,$/.test(t) && !PREIS.test(text(z))) {
      offen = t;
      continue;
    }
    if (!/[a-zäöü]/.test(t)) {
      rubrik = t;
      akt = null;
      continue;
    }
    if (PREIS.test(text(z))) {
      akt = null;
      if (/Preis pro Person|\bMen[uü]\b|Pauschal|inkl\. Getränke/i.test(t)) continue;
      gerichte.push({ rubrik, name: t, beschreibung: "", geschirr: "" });
      continue;
    }
    if (t.includes("|")) {
      if (akt && !akt.beschreibung) {
        akt.beschreibung = t;
        continue;
      }
      const [name, ...rest] = t.split("|").map((s) => s.trim());
      akt = { rubrik, name, beschreibung: rest.join(" | "), geschirr: "" };
      gerichte.push(akt);
      continue;
    }
    // Fliesstext (Einleitung zum Menü) überspringen.
    if (t.length > 90 || /[.!]$/.test(t)) continue;
    akt = { rubrik, name: t, beschreibung: "", geschirr: "" };
    gerichte.push(akt);
  }

  const bemerkung = [
    "Aus Auftragsbestätigung (Bp Event)",
    zeit?.wert ? `Zeit: ${zeit.wert}` : "",
  ].filter(Boolean).join("; ");
  return {
    format: "auftrag",
    name: art?.wert ?? "",
    datum: datumAus(datum?.wert ?? ""),
    gaeste: gaeste ? zahl(gaeste.wert) : null,
    kunde: kunde?.wert ?? "",
    ort: ort ? [ort.wert, ...folgezeilen(ort.i)].filter(Boolean).join(", ") : "",
    bemerkung,
    gerichte,
    personalessen: null,
    mep: { ...MEP_LEER, ablauf: zeit?.wert ?? "" },
  };
}

/** Gang für ein Gericht aus dem PDF: Süsses → Dessert, Brot und Gebäck → Brot, Suppe → Suppe, im Dinner → Hauptgang, sonst Vorspeise. */
export function gangVorschlag(g: Pick<BpGericht, "rubrik" | "name">): string {
  const r = g.rubrik.toLocaleLowerCase("de-CH");
  const n = g.name.toLocaleLowerCase("de-CH");
  if (/sweet|süss|dessert|friandise/.test(r) || /cookie|cake|macaron|éclair|eclair|strudel|crêpe|crepe|brownie|mousse|praline|praliné|torte|kuchen|cinnamon|chocolat|schokolade|friandise|meringue|tartelette süss/.test(n)) return "Dessert";
  if (/gipfeli|croissant|brot|brötli|roll\b|baguette|zopf/.test(n)) return "Brot";
  if (/suppe|soup|velouté|bouillon/.test(n)) return "Suppe";
  if (/^(cocktailspeisen|vorspeise|salat|snacks|auf den tischen)/.test(r)) return "Vorspeise";
  if (/hauptg|dinner|lunch|abendessen|mittagessen|menu|menü/.test(r)) return "Hauptgang";
  return "Vorspeise";
}

/** Bezeichnung in der Menülinie: «Kalb: Tatar | knuspriges Tartelette (Silber Tray)». */
/** Bezeichnung im Menü: Name und Beschreibung. Das Geschirr geht neu in die Mep-Liste (eigenes Feld), nicht mehr in den Namen. */
export function bezeichnungAus(g: BpGericht): string {
  return `${g.name}${g.beschreibung ? `: ${g.beschreibung}` : ""}`.slice(0, 300);
}

/** Bestes Katalog-Gericht für einen Namen aus dem PDF, ab Ähnlichkeit 0.6; sonst null (eigenes Gericht). */
export function katalogVorschlag<T extends { id: string; name: string }>(name: string, katalog: T[]): (T & { score: number }) | null {
  let best: (T & { score: number }) | null = null;
  for (const k of katalog) {
    const s = aehnlichkeit(name, k.name);
    if (s >= 0.6 && (!best || s > best.score)) best = { ...k, score: s };
  }
  return best;
}

/** Die ähnlichsten Katalog-Gerichte (ab 0.3) zur Auswahl in der Prüftabelle, bestes zuerst. */
export function katalogKandidaten<T extends { id: string; name: string }>(name: string, katalog: T[], max = 5): (T & { score: number })[] {
  return katalog
    .map((k) => ({ ...k, score: aehnlichkeit(name, k.name) }))
    .filter((k) => k.score >= 0.3)
    .sort((a, b) => b.score - a.score)
    .slice(0, max);
}

/** Zeile der Prüftabelle im Dialog: ein Gericht aus dem PDF, das der Planer übernimmt oder weglässt. */
export type ImportZeile = {
  key: string;
  uebernehmen: boolean;
  rubrik: string;
  bezeichnung: string;
  gang: string;
  /** Anteil in Prozent als Eingabetext, z.B. «100». */
  anteil: string;
  /** Katalog-Gericht oder leer = eigenes Gericht. */
  gerichtId: string;
  /** Ähnlichkeit des Vorschlags (0–1), nur zur Anzeige. */
  score: number | null;
  /** Geschirr aus dem MEP-Sheet, für die Mep-Liste. */
  geschirr: string;
  /** Bestandteile aus der Bezeichnung mit der bestehenden Komponente, falls es sie gibt; zählt nur beim eigenen Gericht. */
  bestandteile: Bestandteil[];
};

/** Prüftabelle aus dem Entwurf: Katalog-Vorschlag ab 0.6 Ähnlichkeit, Gang aus Rubrik/Name, Anteil 100 %; Personalessen mit Anteil Personen/Gäste.
 *  Zu jedem Gericht werden die Bestandteile in den bestehenden Komponenten gesucht. */
export function importZeilen(e: BpEntwurf, katalog: { id: string; name: string }[], gaenge: string[], komponenten: KomponenteEintrag[] = []): ImportZeile[] {
  const gang = (v: string) => (gaenge.length === 0 || gaenge.includes(v) ? v : gaenge[0]);
  const zeilen: ImportZeile[] = e.gerichte.map((g, i) => {
    const k = katalogVorschlag(g.name, katalog);
    return {
      key: `g${i}`,
      uebernehmen: true,
      rubrik: g.rubrik,
      bezeichnung: bezeichnungAus(g),
      gang: gang(gangVorschlag(g)),
      anteil: "100",
      gerichtId: k?.id ?? "",
      score: k?.score ?? null,
      geschirr: g.geschirr,
      bestandteile: bestandteile(bezeichnungAus(g), komponenten),
    };
  });
  if (e.personalessen) {
    const p = e.personalessen.personen;
    const pg = gangVorschlag({ rubrik: "", name: e.personalessen.text });
    const anteil = p && e.gaeste ? Math.min(100, Math.round((p / e.gaeste) * 1000) / 10) : null;
    zeilen.push({
      key: "personal",
      uebernehmen: true,
      rubrik: "Personalessen",
      bezeichnung: `Personalessen: ${e.personalessen.text}`.slice(0, 300),
      gang: gang(pg === "Vorspeise" ? "Hauptgang" : pg),
      anteil: anteil === null ? "" : String(anteil),
      gerichtId: "",
      score: null,
      geschirr: "",
      bestandteile: bestandteile(e.personalessen.text, komponenten),
    });
  }
  return zeilen;
}

export type ImportGericht = { gericht_id: string | null; bezeichnung: string; gang: string; anteil: number; geschirr: string | null; komponenten: string[] };

/** Gerichte für anlass_importieren: nur angehakte; Anteil in Prozent über 0 bis 100. */
export function importGerichte(zeilen: ImportZeile[]): { gerichte: ImportGericht[] } | { fehler: string } {
  const gerichte: ImportGericht[] = [];
  for (const z of zeilen) {
    if (!z.uebernehmen) continue;
    const name = z.bezeichnung.trim();
    if (!name) return { fehler: "Jedes übernommene Gericht braucht eine Bezeichnung." };
    if (!z.gang) return { fehler: `Gang wählen für «${name.slice(0, 40)}».` };
    const a = Number(z.anteil.trim().replace(",", "."));
    if (!z.anteil.trim() || !Number.isFinite(a) || a <= 0 || a > 100) return { fehler: `Anteil für «${name.slice(0, 40)}»: Zahl über 0 bis 100 %.` };
    gerichte.push({
      gericht_id: z.gerichtId || null, bezeichnung: name, gang: z.gang, anteil: Math.round(a * 10) / 1000, geschirr: z.geschirr.trim() || null,
      komponenten: z.gerichtId ? [] : [...new Set(z.bestandteile.map((b) => b.komponenteId).filter(Boolean))],
    });
  }
  return { gerichte };
}
