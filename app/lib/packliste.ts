// Packliste pro Spiel (Scan-App S4). Soll, Ist, Kisten, Gewicht und jedes Scan-Ergebnis rechnet die Datenbank
// (Views packliste, etikett_kiste, kiste_gewicht, logistik_gewicht; Funktionen beutel_einpacken usw.).
// Hier werden nur Texte gebildet und Zeilen gezählt.
import type { Database } from "./database.types";
import { formatDatum, formatZahl } from "./format";

type V = Database["public"]["Views"];
export type Zeile = V["packliste"]["Row"];
export type OhneEtikett = V["packliste_ohne_etikett"]["Row"];
export type Kiste = V["etikett_kiste"]["Row"];
export type KisteGewicht = V["kiste_gewicht"]["Row"];
export type Logistik = V["logistik_gewicht"]["Row"];

type Pill = "ok" | "info" | "warn" | "critical" | "neutral";

/** Antwort der Scan-Funktionen der Datenbank (beutel_einpacken, beutel_auspacken, scan_erfassen). */
export type ScanAntwort = {
  ergebnis: string;
  farbe: "gruen" | "gelb" | "rot";
  meldung: string;
  eingepackt?: boolean;
  ausgepackt?: boolean;
  bestaetigung?: boolean;
  klaeren?: boolean;
  hinweise?: { code: string; text: string }[];
};

export const farbePill = (farbe: string): Pill => (farbe === "gruen" ? "ok" : farbe === "gelb" ? "warn" : "critical");

/** Stand eines Produkts in der Packliste. «Fehlt noch» ist kein Fehler (info). */
export function standText(status: string | null): { text: string; pill: Pill } {
  switch (status) {
    case "erreicht": return { text: "gepackt", pill: "ok" };
    case "offen": return { text: "fehlt noch", pill: "info" };
    case "zusaetzlich": return { text: "zusätzlich", pill: "neutral" };
    default: return { text: "[Menge]", pill: "neutral" };
  }
}

export function kistenZustand(zustand: string | null): { text: string; pill: Pill } {
  switch (zustand) {
    case "offen": return { text: "offen", pill: "info" };
    case "verladen": return { text: "verladen", pill: "ok" };
    case "angekommen": return { text: "angekommen", pill: "ok" };
    case "abgeschlossen": return { text: "abgeschlossen", pill: "neutral" };
    case "aufgeloest": return { text: "aufgelöst", pill: "neutral" };
    default: return { text: "[Zustand]", pill: "neutral" };
  }
}

/** Kennzahlen eines Spiels. Aufgelöste Kisten zählen nicht. */
export function kennzahlen(zeilen: Zeile[], kisten: Kiste[]): { imSoll: number; gepackt: number; zusaetzlich: number; zuKlaeren: number; kisten: number; verladen: number; angekommen: number } {
  const k = kisten.filter((x) => x.zustand !== "aufgeloest");
  return {
    imSoll: zeilen.filter((z) => z.status !== "zusaetzlich").length,
    gepackt: zeilen.filter((z) => z.status === "erreicht").length,
    zusaetzlich: zeilen.filter((z) => z.status === "zusaetzlich").length,
    zuKlaeren: zeilen.reduce((n, z) => n + (z.zu_klaeren ?? 0), 0),
    kisten: k.length,
    verladen: k.filter((x) => x.zustand === "verladen" || x.zustand === "angekommen" || x.zustand === "abgeschlossen").length,
    angekommen: k.filter((x) => x.zustand === "angekommen" || x.zustand === "abgeschlossen").length,
  };
}

/** Gewicht in kg mit zwei Stellen; fehlt es, der Platzhalter. */
export const gewichtText = (kg: number | null | undefined): string => (kg === null || kg === undefined ? "[Gewicht]" : `${formatZahl(kg, 2)} kg`);

/** Gewicht einer Kiste: mit Tara, wenn vollständig; sonst der Inhalt mit dem Vermerk «ohne Tara». */
export function kisteGewichtText(g: Pick<KisteGewicht, "beutel" | "brutto_kg" | "netto_kg"> | undefined): string {
  if (!g || !g.beutel) return "–";
  return g.brutto_kg !== null ? gewichtText(g.brutto_kg) : `${gewichtText(g.netto_kg)} ohne Tara`;
}

export const transportartText = (t: string | null): string => (t ? t.charAt(0).toLocaleUpperCase("de-CH") + t.slice(1) : "Ohne Lagerart");

const kistenText = (n: number | null): string => (n === null ? "[Kisten]" : `${formatZahl(n)} ${n === 1 ? "Kiste" : "Kisten"}`);

/** Was am Planwert einer Zeile fehlt, als Liste von Sätzen. */
export function logistikLuecken(z: Logistik): string[] {
  const l: string[] = [];
  const p = (n: number | null, text: string) => {
    if (n) l.push(`${formatZahl(n)} ${n === 1 ? "Produkt" : "Produkte"} ${text}`);
  };
  p(z.produkte_stueck, "in Stück ohne Gewicht");
  p(z.produkte_ohne_menge, "ohne Menge im Bedarf");
  p(z.produkte_ohne_fuellmenge, "ohne Füllmenge pro Kiste am Rezept");
  p(z.produkte_ohne_tara, "ohne Tara für den Planwert");
  if (z.ist_beutel_stueck) l.push(`${formatZahl(z.ist_beutel_stueck)} gepackte Beutel in Stück ohne Gewicht`);
  if (z.ist_kisten_ohne_tara) l.push(`${formatZahl(z.ist_kisten_ohne_tara)} gepackte ${z.ist_kisten_ohne_tara === 1 ? "Kiste" : "Kisten"} ohne Tara`);
  if (z.liter_annahme) l.push("Annahme: 1 l = 1 kg");
  return l;
}

/**
 * Angabe für die Logistik als Text zum Kopieren: pro Transportart der Planwert aus dem Bedarf und der Stand der gepackten Kisten.
 * Unvollständige Zahlen stehen als Platzhalter, die Lücken darunter.
 */
export function logistikText(spiel: { anlass: string; service: string; datum: string | null }, zeilen: Logistik[]): string {
  const kopf = `${spiel.anlass} · ${spiel.service}${spiel.datum ? ` · ${formatDatum(spiel.datum)}` : ""}`;
  const teile = [...zeilen]
    .sort((a, b) => (a.sortierung ?? 9) - (b.sortierung ?? 9))
    .map((z) => {
      const zeile = [
        `${transportartText(z.transportart)}:`,
        `  Plan: rund ${kistenText(z.soll_kisten)}, ${gewichtText(z.soll_netto_kg)} ohne Tara, ${gewichtText(z.soll_brutto_kg)} mit Tara`,
        `  Gepackt: ${kistenText(z.ist_kisten ?? 0)}, ${gewichtText(z.ist_netto_kg ?? 0)} ohne Tara, ${gewichtText(z.ist_brutto_kg)} mit Tara`,
      ];
      const luecken = logistikLuecken(z);
      if (luecken.length) zeile.push(`  Hinweis: ${luecken.join("; ")}`);
      return zeile.join("\n");
    });
  return [kopf, "Gewicht der Speisen in IFCO-Kisten (ohne Geschirr, Geräte und Getränke)", "", ...teile].join("\n");
}

/** Kisten, die beim Abschluss einen Entscheid brauchen: mit Inhalt und ohne Ankunfts-Scan. */
export const kistenOhneAnkunft = (kisten: Kiste[]): Kiste[] => kisten.filter((k) => (k.zustand === "offen" || k.zustand === "verladen") && (k.beutel ?? 0) > 0);

export type Entscheid = "verbraucht" | "lager" | "entsorgt";
/** «Zurück ins Lager» gibt es nur für Kisten, die nie verladen wurden (Spezifikation, Punkt 7 ist offen). */
export function entscheidOptionen(zustand: string | null): { value: Entscheid; label: string }[] {
  const o: { value: Entscheid; label: string }[] = [{ value: "verbraucht", label: "verbraucht" }];
  if (zustand === "offen") o.push({ value: "lager", label: "zurück ins Lager" });
  o.push({ value: "entsorgt", label: "entsorgt" });
  return o;
}

/** Ein Entscheid für alle Kisten; wo er nicht erlaubt ist (verladen → zurück ins Lager), bleibt der bisherige. */
export function fuerAlleKisten(kisten: Kiste[], wahl: Entscheid, bisher: Record<string, Entscheid | "">): Record<string, Entscheid | ""> {
  const neu = { ...bisher };
  for (const k of kisten) if (k.code && entscheidOptionen(k.zustand).some((o) => o.value === wahl)) neu[k.code] = wahl;
  return neu;
}

const ART_NAME: Record<string, string> = { kuehlbox: "Kühlbox", rollwagen: "Rollwagen", palette: "Palette" };

/**
 * «Kiste 2 von 5», «Kühlbox 3 von 5», «Rollwagen 1 von 1», «Palette 2 von 3». Kisten und Kühlboxen teilen die
 * Laufnummer im Spiel; Rollwagen und Paletten zählen je für sich (Migration 20261205120000).
 */
export const kisteTitel = (k: { laufnummer: number | null; kisten_im_spiel?: number | null; gebinde_art?: string | null }): string =>
  `${ART_NAME[k.gebinde_art ?? ""] ?? "Kiste"} ${k.laufnummer ?? "?"}${k.kisten_im_spiel ? ` von ${k.kisten_im_spiel}` : ""}`;

/** Ladungsträger: Rollwagen oder Palette. Kisten werden auf ihn geladen; ein Scan beim Verladen nimmt sie mit. */
export const istTraeger = (k: { gebinde_art?: string | null }): boolean => k.gebinde_art === "rollwagen" || k.gebinde_art === "palette";

/**
 * Nicht sortenrein: Kühlbox, Rollwagen, Beipack und eine IFCO-Kiste, die auf «gemischt» steht, dürfen verschiedene
 * Produkte enthalten (wie in der Datenbank, Migration 20261214090000).
 */
export const istGemischt = (k: { gebinde_art?: string | null; beipack_zu_code?: string | null; gemischt?: boolean | null }): boolean =>
  k.gebinde_art === "kuehlbox" || k.gebinde_art === "rollwagen" || !!k.beipack_zu_code || !!k.gemischt;

/** Nur eine offene IFCO-Kiste ohne Beipack-Bezug wechselt zwischen sortenrein und gemischt. */
export const kannMischenWaehlen = (k: { gebinde_art?: string | null; beipack_zu_code?: string | null; traeger?: boolean | null; zustand?: string | null }): boolean =>
  (k.gebinde_art ?? "ifco") === "ifco" && !k.beipack_zu_code && !k.traeger && k.zustand === "offen";

/** Eine Kühlbox ist nicht sortenrein: verschiedene Produkte dürfen hinein (Datenbank, Migration 20261201160000). */
export const istKuehlbox = (k: { gebinde_art?: string | null }): boolean => k.gebinde_art === "kuehlbox";

/** Inhalt für Liste und Etikett: «Beeren · P0003», gemischt mit mehreren Produkten «3 Produkte: …», sonst «leer» (gemischte IFCO: «leer, gemischt»). */
export function kisteInhalt(k: Pick<Kiste, "produkt" | "produkt_code"> & { produkte?: number | null; gemischt?: boolean | null }): string {
  if (!k.produkt) return k.gemischt ? "leer, gemischt" : "leer";
  if ((k.produkte ?? 0) > 1) return `${k.produkte} Produkte: ${k.produkt}`;
  return k.produkt_code ? `${k.produkt} · ${k.produkt_code}` : k.produkt;
}

// --- Packliste wie eine Einkaufsliste (Migration 20261202120000) -----------------------------------------------------
// Soll, Ist, erledigt, Abteilung und Fortschritt rechnet die Datenbank (packliste_position, packliste_fortschritt).
export type Position = V["packliste_position"]["Row"];
export type Fortschritt = V["packliste_fortschritt"]["Row"];
export type Abteilung = { titel: string; positionen: Position[]; offen: number; total: number };

/** Grund, warum eine Position kein Etikett hat, in Worten für die Liste. */
export function grundText(grund: string | null): string {
  switch (grund) {
    case "Status Zukauf": return "Zukauf";
    case "nur vor Ort": return "vor Ort";
    case "Status offen": return "Systemzuteilung offen";
    default: return grund ?? "";
  }
}

/** Positionen nach Abteilung (Lagerung) wie Regale; offene zuerst, sonst nach Name. «nurOffen» blendet Erledigtes aus, ausser was in
 * «behalten» steht: eben Gepacktes bleibt an seinem Platz, damit die Liste unter dem Finger nicht springt. */
export function abteilungen(positionen: Position[], nurOffen = false, behalten: ReadonlySet<string> = new Set()): Abteilung[] {
  const fertig = (p: Position) => !!p.erledigt && !behalten.has(p.position ?? "");
  const gruppen = new Map<string, { sort: number; liste: Position[] }>();
  for (const p of positionen) {
    const titel = p.abteilung ?? "Ohne Lagerung";
    const g = gruppen.get(titel) ?? { sort: p.abteilung_sortierung ?? 9, liste: [] };
    g.liste.push(p);
    gruppen.set(titel, g);
  }
  return [...gruppen.entries()]
    .sort((a, b) => a[1].sort - b[1].sort || a[0].localeCompare(b[0], "de-CH"))
    .map(([titel, g]) => {
      const zaehlen = g.liste.filter((p) => p.zaehlt);
      const sortiert = [...g.liste].sort((a, b) => Number(fertig(a)) - Number(fertig(b)) || (a.name ?? "").localeCompare(b.name ?? "", "de-CH"));
      return {
        titel,
        positionen: nurOffen ? sortiert.filter((p) => !fertig(p)) : sortiert,
        offen: zaehlen.filter((p) => !p.erledigt).length,
        total: zaehlen.length,
      };
    })
    .filter((a) => a.positionen.length > 0);
}

/** Unterzeile einer Position: «0.12 von 0.36 kg · 2 Beutel · im Lager 5» oder «Zukauf · in Kühlbox 2». */
export function positionText(p: Position): string {
  if (p.art === "abhaken") {
    return [grundText(p.grund), p.kisten_text ? `in ${p.kisten_text}` : null].filter(Boolean).join(" · ");
  }
  const teile = [
    p.status === "ohne_soll" ? `${formatZahl(p.ist ?? 0, 2)} ${p.einheit ?? ""} von [Menge]` : `${formatZahl(p.ist ?? 0, p.einheit === "Stk" ? 0 : 2)} von ${formatZahl(p.soll ?? 0, p.einheit === "Stk" ? 0 : 2)} ${p.einheit ?? ""}`,
    `${formatZahl(p.beutel ?? 0)} Beutel`,
    p.status === "zusaetzlich" ? "zusätzlich" : null,
    p.kisten_text ? `in ${p.kisten_text}` : null,
    p.erledigt ? null : `im Lager ${formatZahl(p.lager_beutel ?? 0)}`,
    p.zu_klaeren ? `${formatZahl(p.zu_klaeren)} zu klären` : null,
  ];
  return teile.filter(Boolean).join(" · ");
}

/** «7 von 12 Positionen»; ohne Positionen ein Satz statt «0 von 0». */
export function fortschrittText(f: Pick<Fortschritt, "erledigt" | "positionen"> | null | undefined): string {
  if (!f || !f.positionen) return "Keine Positionen";
  return `${formatZahl(f.erledigt ?? 0)} von ${formatZahl(f.positionen)} ${f.positionen === 1 ? "Position" : "Positionen"}`;
}

/** Breite des Fortschrittsbalkens in Prozent (0 bis 100). */
export const fortschrittBreite = (f: Pick<Fortschritt, "erledigt" | "positionen"> | null | undefined): number =>
  f && f.positionen ? Math.min(100, Math.max(0, ((f.erledigt ?? 0) / f.positionen) * 100)) : 0;

/** Position eines gescannten Beutels (über sein Produkt), damit die Liste sie hervorheben kann. */
export const positionZuProdukt = (positionen: Position[], produktId: string | null | undefined): Position | undefined =>
  produktId ? positionen.find((p) => p.art === "beutel" && p.produkt_id === produktId) : undefined;

/** Auswahl in der Scan-App: «Leidessen Roffi · Apéro riche · 05.12.2026 · 3 von 30 Positionen». */
export function serviceLabel(s: { anlass: string; service: string; datum: string | null }, f: Fortschritt | undefined): string {
  return [s.anlass, s.service, s.datum ? formatDatum(s.datum) : null, f ? fortschrittText(f) : null].filter(Boolean).join(" · ");
}

// --- Rückschub nach dem Anlass (Migration 20261202130000) ------------------------------------------------------------
// Regeln (gekühlt, TK, aufgetaut, Hot-Fill) und Zahlen kommen aus der Datenbank (beutel_rueckschub, rueckschub_position).
export type RueckPosition = V["rueckschub_position"]["Row"];

/** Unterzeile im Rückschub: «2 von 3 Beutel zurück · 1 entsorgt · 1 offen» oder «mitgenommen 10.00 l · zurück 3.50 l». */
export function rueckschubText(p: RueckPosition): string {
  if (p.art === "abhaken") {
    return [`mitgenommen ${formatMengeText(p.menge_mit, p.einheit)}`, p.menge_zurueck === null ? "Rest noch nicht erfasst" : `zurück ${formatMengeText(p.menge_zurueck, p.einheit)}`].join(" · ");
  }
  return [
    `${formatZahl(p.zurueck ?? 0)} von ${formatZahl(p.mitgenommen ?? 0)} Beutel zurück`,
    p.entsorgt ? `${formatZahl(p.entsorgt)} entsorgt` : null,
    p.offen ? `${formatZahl(p.offen)} offen` : null,
  ].filter(Boolean).join(" · ");
}

const formatMengeText = (wert: number | null, einheit: string | null): string =>
  wert === null ? "[Menge]" : `${formatZahl(wert, einheit === "Stk" ? 0 : 2)} ${einheit ?? ""}`.trim();

/** Stand des Rückschubs: erledigte Positionen (alle Beutel zurückgescannt bzw. Rest erfasst) von allen. */
export const rueckschubStand = (liste: RueckPosition[]): { erledigt: number; positionen: number } => ({
  erledigt: liste.filter((p) => p.erledigt).length,
  positionen: liste.length,
});

// --- Rollwagen, Paletten, Beipack (Migration 20261205120000) ---------------------------------------------------------
// Gewicht und Herleitung rechnet die View ladeliste; hier nur Texte und die Gruppierung für die Anzeige.
export type Lade = V["ladeliste"]["Row"];

/**
 * Gewicht eines Ladungsträgers: «412.50 kg gesamt» mit Tara; fehlt nur die Tara des Rollwagens oder der Palette,
 * «84.20 kg Ladung + Tara [Gewicht]»; fehlt das Gewicht einer Kiste, der Platzhalter.
 */
export function gewichtTraeger(l: Pick<Lade, "brutto_kg" | "ladung_kg" | "tara_kg">): string {
  if (l.brutto_kg !== null && l.brutto_kg !== undefined) return `${gewichtText(l.brutto_kg)} gesamt`;
  if (l.ladung_kg !== null && l.ladung_kg !== undefined) return `${gewichtText(l.ladung_kg)} Ladung + Tara [Gewicht]`;
  return "[Gewicht]";
}

export type LadeGruppe = { traeger: Lade | null; kisten: Lade[] };

/**
 * Kisten nach Ladungsträger gruppiert, in der Reihenfolge Rollwagen, Paletten, dann «ohne Ladungsträger». Beipacks
 * stehen direkt unter ihrer Kiste. Ein Ladungsträger eines anderen Services (Palette für mehrere Spiele) erscheint,
 * sobald eine Kiste dieses Services darauf steht.
 */
export function ladeGruppen(liste: Lade[]): LadeGruppe[] {
  const traeger = liste.filter((l) => l.traeger).sort((a, b) => (a.gebinde_art ?? "").localeCompare(b.gebinde_art ?? "") * -1 || (a.laufnummer ?? 0) - (b.laufnummer ?? 0));
  const kisten = liste.filter((l) => !l.traeger);
  const ordnen = (xs: Lade[]): Lade[] => {
    const haupt = xs.filter((x) => !x.beipack_zu_code || !xs.some((y) => y.code === x.beipack_zu_code)).sort((a, b) => (a.laufnummer ?? 0) - (b.laufnummer ?? 0));
    return haupt.flatMap((h) => [h, ...xs.filter((x) => x.beipack_zu_code === h.code)]);
  };
  const gruppen: LadeGruppe[] = traeger.map((t) => ({ traeger: t, kisten: ordnen(kisten.filter((x) => x.auf_traeger_code === t.code)) }));
  const lose = kisten.filter((x) => !x.auf_traeger_code || !traeger.some((t) => t.code === x.auf_traeger_code));
  if (lose.length) gruppen.push({ traeger: null, kisten: ordnen(lose) });
  return gruppen;
}

/** Inhalt einer Zeile der Ladeliste: Produkte und abgehakte Positionen, bei einem Ladungsträger die Kisten darauf. */
export function ladeInhalt(l: Pick<Lade, "traeger" | "produkt" | "abgehakt" | "kisten_auf" | "beutel">): string {
  if (l.traeger) {
    const teile = [l.kisten_auf ? `${formatZahl(l.kisten_auf)} ${l.kisten_auf === 1 ? "Kiste" : "Kisten"}` : null, l.beutel ? `${formatZahl(l.beutel)} Beutel direkt` : null, l.abgehakt];
    return teile.filter(Boolean).join(" · ") || "leer";
  }
  return [l.produkt, l.abgehakt].filter(Boolean).join(" · ") || "leer";
}

/** Noch offene Positionen für die Zeile unter dem Kamerabild: «Noch offen (3): Risotto, Brot, Salat». */
export function offenKurz(positionen: Position[], max = 4): string {
  const offen = positionen.filter((p) => p.zaehlt && !p.erledigt);
  if (!offen.length) return positionen.length ? "Alles gepackt." : "";
  const namen = offen.slice(0, max).map((p) => p.name ?? "[Position]");
  return `Noch offen (${formatZahl(offen.length)}): ${namen.join(", ")}${offen.length > max ? " …" : ""}`;
}

/** Montag der nächsten Woche (wie die Freitags-Routine «Wagen für die Anlässe der nächsten Woche»), als JJJJ-MM-TT. */
export function naechsterMontag(heute: Date): string {
  const d = new Date(heute.getFullYear(), heute.getMonth(), heute.getDate());
  d.setDate(d.getDate() + (((8 - d.getDay()) % 7) || 7));
  return isoTag(d);
}

export const isoTag = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Tag plus n Tage, als JJJJ-MM-TT (ohne Zeitzonen-Verschiebung). */
export function plusTage(iso: string, n: number): string {
  const [j, m, t] = iso.split("-").map(Number);
  return isoTag(new Date(j, m - 1, t + n));
}

/** Stand des Rollwagen-Etiketts aus der View rollwagen_liste. */
export function etikettStand(r: { code: string | null; druck_status: string | null; druck_fehler?: string | null }): { text: string; pill: "ok" | "info" | "warn" | "neutral" } {
  if (!r.code) return { text: "noch kein Rollwagen", pill: "neutral" };
  if (r.druck_status === "gedruckt") return { text: "gedruckt", pill: "ok" };
  if (r.druck_status === "fehler") return { text: `Druckfehler${r.druck_fehler ? `: ${r.druck_fehler}` : ""}`, pill: "warn" };
  if (r.druck_status === "zu_drucken") return { text: "zu drucken (Liste auf Heute)", pill: "neutral" };
  if (!r.druck_status) return { text: "kein Druckauftrag", pill: "warn" };
  return { text: "wartet auf den Drucker", pill: "info" };
}

// --- Auswahl der Services (Migration 20261205191544 anlass_abschluss) -----------------------------------------------
// Welche Services Packliste und Scannen anbieten, entscheidet die View service_auswahl: offene Anlässe immer,
// durchgeführte noch 7 Tage (Rückschub) und solange eine Kiste nicht abgeschlossen ist.
export type AuswahlZeile = V["service_auswahl"]["Row"];
export type AuswahlService = {
  id: string;
  name: string;
  datum: string | null;
  reihenfolge: number;
  vorbei: boolean;
  /** Warum der Service in der Auswahl steht: «offen», «1 Kiste nicht abgeschlossen», «Rückschub bis 12.12.». */
  grund: string;
  /** «wellen»: Saison mit Wellen (Spengler Cup), «anlass»: Kleinanlass. Bestimmt die Beschriftung, siehe begriff(). */
  produktion: string;
  anlassId: string | null;
  /** Letzter Tag des ganzen Anlasses. */
  anlassEnde: string | null;
  /** Kisten, die weder abgeschlossen noch aufgelöst sind. */
  kistenOffen: number;
  anlass: { name: string; status: string; sicherheitskontrolle: boolean };
};

export function auswahlAus(zeilen: AuswahlZeile[]): AuswahlService[] {
  return zeilen.flatMap((z) =>
    z.id
      ? [{
          id: z.id,
          name: z.name ?? "[Service]",
          datum: z.datum,
          reihenfolge: z.reihenfolge ?? 0,
          vorbei: !!z.vorbei,
          grund: z.grund ?? "offen",
          produktion: z.produktion ?? "anlass",
          anlassId: z.anlass_id,
          anlassEnde: z.anlass_ende,
          kistenOffen: z.kisten_offen ?? 0,
          anlass: { name: z.anlass ?? "[Anlass]", status: z.anlass_status ?? "", sicherheitskontrolle: !!z.sicherheitskontrolle },
        }]
      : [],
  );
}

/**
 * Wie ein Service heisst: beim Spengler Cup (Saison mit Wellen) «Spiel», sonst ist er einfach der Anlass
 * (Dominik, 05.12.2026). Ohne gewählten Service gilt «Anlass».
 */
export type Begriff = {
  wort: "Spiel" | "Anlass";
  /** Genitiv: «des Spiels» / «des Anlasses». */
  des: string;
  /** Genitiv: «dieses Spiels» / «dieses Anlasses». */
  dieses: string;
  /** Dativ: «zu diesem Spiel» / «zu diesem Anlass». */
  zuDiesem: string;
  /** Akkusativ: «dieses Spiel» / «diesen Anlass». */
  diesen: string;
};
export function begriff(s: { produktion?: string | null } | null | undefined): Begriff {
  return s?.produktion === "wellen"
    ? { wort: "Spiel", des: "des Spiels", dieses: "dieses Spiels", zuDiesem: "zu diesem Spiel", diesen: "dieses Spiel" }
    : { wort: "Anlass", des: "des Anlasses", dieses: "dieses Anlasses", zuDiesem: "zu diesem Anlass", diesen: "diesen Anlass" };
}

/** Titel im Abschluss: beim Spengler Cup der Service («Spiel 3»), sonst der Anlass («Leidessen Roffi»). */
export function abschlussTitel(s: { name: string; produktion?: string | null; anlass: { name: string } }): string {
  return begriff(s).wort === "Spiel" ? s.name : s.anlass.name;
}

/** Letzter Tag dessen, was abgeschlossen wird: beim Spengler Cup das Spiel, sonst der ganze Anlass. */
const abschlussTag = (s: AuswahlService): string | null => (begriff(s).wort === "Spiel" ? s.datum : s.anlassEnde ?? s.datum);
/** Abschliessen geht ab dem letzten Tag; ohne Datum immer. Die Datenbank prüft dasselbe. */
export const abschliessbar = (s: AuswahlService, heute: string): boolean => (abschlussTag(s) ?? heute) <= heute;
/** Der letzte Tag ist vorbei. */
export const durch = (s: AuswahlService, heute: string): boolean => (abschlussTag(s) ?? heute) < heute;
/** Was ein Abschluss umfasst: beim Spengler Cup nur das Spiel, sonst alle Services des Anlasses. */
export const abschlussServices = (liste: AuswahlService[], s: AuswahlService): AuswahlService[] =>
  begriff(s).wort === "Spiel" || !s.anlassId ? [s] : liste.filter((x) => x.anlassId === s.anlassId);

/** Start der Auswahl: der nächste Service, der nicht vorbei ist; sind alle vorbei, der letzte. */
export function startService(liste: AuswahlService[]): string {
  return (liste.find((s) => !s.vorbei) ?? liste[liste.length - 1])?.id ?? "";
}

/** Service zum Abschliessen eines Anlasses: der erste vergangene mit offenen Kisten, sonst sein erster; null ohne Anlass oder Treffer. */
export function serviceFuerAnlass(liste: AuswahlService[], anlassId: string | null): string | null {
  const l = anlassId ? liste.filter((s) => s.anlassId === anlassId) : [];
  return (l.find((s) => s.vorbei && s.kistenOffen > 0) ?? l[0])?.id ?? null;
}

/** Zusatz in der Auswahl für Services, die vorbei sind (Rückschub, Kisten offen). */
export function auswahlZusatz(s: AuswahlService): string | null {
  if (!s.vorbei) return null;
  if (s.kistenOffen > 0) return `${s.kistenOffen} ${s.kistenOffen === 1 ? "Kiste" : "Kisten"} nicht abgeschlossen`;
  return s.grund !== "offen" ? s.grund : null;
}
