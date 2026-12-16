import { fehlerText } from "./fehler";
// Systemzuteilung: Komponenten mit Produktion, Lagerung, Regeneration und CF-Stufe.
// Status, Haltbarkeit und Prüfhinweise rechnet die Datenbank (Views komponente_zuteilung,
// komponente_pruefhinweis). Die App liest, filtert und schreibt nur die Eingabefelder.
import type { Database } from "./database.types";

export type Zuteilung = Database["public"]["Views"]["komponente_zuteilung"]["Row"];
export type Hinweis = Database["public"]["Views"]["komponente_pruefhinweis"]["Row"];
export type System = Database["public"]["Tables"]["produktionssystem"]["Row"];
export type Regeneration = Database["public"]["Tables"]["regenerationsart"]["Row"];
export type KomponenteUpdate = Pick<
  Database["public"]["Tables"]["komponente"]["Update"],
  "name" | "ab_lager" | "sauce_etikett" | "kategorie" | "posten" | "stueck_g" | "produktion" | "lager_0_2" | "lager_tk" | "lager_trocken" | "lager_tage" | "regeneration" | "cf_stufe" | "bemerkung"
>;

/** Wer die Komponente herstellt (komponente.posten, Prüfung in der Datenbank). Vorgabe Küche. */
export const POSTEN = ["Küche", "Patisserie"] as const;
export type Posten = (typeof POSTEN)[number];
export const postenAus = (w: string | null | undefined): Posten => (w === "Patisserie" ? "Patisserie" : "Küche");

export type Formular = {
  name: string;
  ab_lager: boolean;
  /** Sauce separat abgepackt: zweites Etikett «Sauce» zu jedem Beutel (nur Etikett, kein eigener Bestand). */
  sauce_etikett: boolean;
  kategorie: string;
  posten: Posten;
  /** Gewicht eines Stücks in g (Brownie, Stück Kuchen), für die Stückzahl auf der Mep-Liste. Leer = unbekannt. */
  stueck_g: string;
  produktion: string[];
  lager_0_2: boolean;
  lager_tk: boolean;
  lager_trocken: boolean;
  lager_tage: string;
  regeneration: string[];
  cf_stufe: string;
  bemerkung: string;
};

export function formularAus(z: Zuteilung): Formular {
  return {
    name: z.name ?? "",
    ab_lager: !!z.ab_lager,
    sauce_etikett: !!z.sauce_etikett,
    kategorie: z.kategorie ?? "",
    posten: postenAus(z.posten),
    stueck_g: z.stueck_g === null || z.stueck_g === undefined ? "" : String(z.stueck_g),
    produktion: z.produktion ?? [],
    lager_0_2: !!z.lager_0_2,
    lager_tk: !!z.lager_tk,
    lager_trocken: !!z.lager_trocken,
    lager_tage: z.lager_tage === null ? "" : String(z.lager_tage),
    regeneration: z.regeneration ?? [],
    cf_stufe: z.cf_stufe === null ? "" : String(z.cf_stufe),
    bemerkung: z.bemerkung ?? "",
  };
}

/** Code in einer Liste ein- oder ausschalten, Reihenfolge nach der Stammtabelle. */
export function umschalten(liste: string[], code: string, an: boolean, reihenfolge: string[]): string[] {
  const neu = an ? [...new Set([...liste, code])] : liste.filter((c) => c !== code);
  return neu.sort((a, b) => reihenfolge.indexOf(a) - reihenfolge.indexOf(b));
}

/** Economat (trocken, bis 18 °C) schliesst 0–2 °C und TK aus: Wer das eine ankreuzt, nimmt das andere weg. */
export function lagerartSetzen(f: Formular, feld: "lager_0_2" | "lager_tk" | "lager_trocken", an: boolean): Formular {
  if (!an) return { ...f, [feld]: false };
  return feld === "lager_trocken" ? { ...f, lager_trocken: true, lager_0_2: false, lager_tk: false } : { ...f, [feld]: true, lager_trocken: false };
}

/** Zukauf = CF-Stufe 4 oder 5 (wie die View komponente_zuteilung). */
export const istZukauf = (f: Pick<Formular, "cf_stufe">): boolean => f.cf_stufe === "4" || f.cf_stufe === "5";

/**
 * Schalter «Zukauf»: ein setzt CF 4, wenn noch keine Zukauf-Stufe gewählt ist (CF 5 bleibt); aus nimmt CF 4/5 weg
 * (CF-Stufe «keine Angabe»). Produktion, Lagerung und Regeneration bleiben, wie sie sind.
 */
export function zukaufSetzen(f: Formular, an: boolean): Formular {
  if (an) return istZukauf(f) ? f : { ...f, cf_stufe: "4" };
  return istZukauf(f) ? { ...f, cf_stufe: "" } : f;
}

/** Status, wie ihn die Datenbank nach dem Speichern rechnet (View komponente_zuteilung). */
export function statusAus(f: Pick<Formular, "cf_stufe" | "produktion">): "Zukauf" | "offen" | "ok" {
  if (istZukauf(f)) return "Zukauf";
  return f.produktion.length ? "ok" : "offen";
}

/** Formular → Update für die Tabelle komponente. Prüft nur Eingabeformate; die Fachregeln prüft die Datenbank. */
export function updateAus(f: Formular): { update: KomponenteUpdate } | { fehler: string } {
  const tageText = f.lager_tage.trim();
  let lager_tage: number | null = null;
  if (tageText !== "") {
    lager_tage = /^\d+$/.test(tageText) ? Number(tageText) : NaN;
    // 0 hätte keine Wirkung auf die Haltbarkeit (View übersteuert erst ab 1 Tag); Obergrenze = Postgres integer.
    if (!(lager_tage >= 1 && lager_tage <= 2147483647)) return { fehler: "Lagerung Tage: ganze Zahl ab 1 eingeben, oder leer lassen (Haltbarkeit aus der Produktion)." };
  }
  let cf_stufe: number | null = null;
  if (f.cf_stufe !== "") {
    cf_stufe = Number(f.cf_stufe);
    if (!Number.isInteger(cf_stufe) || cf_stufe < 0 || cf_stufe > 5) return { fehler: "CF-Stufe: 0 bis 5 oder leer." };
  }
  const stueckText = f.stueck_g.trim().replace(",", ".");
  let stueck_g: number | null = null;
  if (stueckText !== "") {
    stueck_g = /^\d+(\.\d+)?$/.test(stueckText) ? Number(stueckText) : NaN;
    if (!(stueck_g > 0)) return { fehler: "Stückgewicht: Gramm über 0 eingeben (z. B. 40), oder leer lassen." };
  }
  const name = f.name.trim().replace(/\s+/g, " ");
  if (!name) return { fehler: "Name eingeben." };
  if (!f.kategorie) return { fehler: "Kategorie wählen." };
  return {
    update: {
      name,
      ab_lager: f.ab_lager,
      sauce_etikett: f.sauce_etikett,
      kategorie: f.kategorie,
      posten: f.posten,
      stueck_g,
      produktion: f.produktion,
      lager_0_2: f.lager_0_2,
      lager_tk: f.lager_tk,
      lager_trocken: f.lager_trocken,
      lager_tage,
      regeneration: f.regeneration,
      cf_stufe,
      bemerkung: f.bemerkung.trim() === "" ? null : f.bemerkung.trim(),
    },
  };
}

/** Lagerung als Text: «0–2 °C, 5 Tage» oder «Economat, 90 Tage». «gedeckt» wird nicht mehr erfasst (durch Economat ersetzt). */
export function lagerungText(z: Pick<Zuteilung, "lager_0_2" | "lager_tk" | "lager_tage"> & Partial<Pick<Zuteilung, "lager_trocken">>): string {
  const teile = [
    z.lager_0_2 ? "0–2 °C" : null,
    z.lager_tk ? "TK" : null,
    z.lager_trocken ? "Economat" : null,
    z.lager_tage !== null && z.lager_tage !== undefined ? `${z.lager_tage} Tage` : null,
  ].filter(Boolean);
  return teile.length ? teile.join(", ") : "–";
}

export type Filter = { kategorie: string; status: string; posten?: "" | Posten; hinweis: "" | "mit" | "rot" | "gelb" | "ohne"; suche: string; bedarf?: boolean };

/** Filter aus der Adresse, z.B. vom Leitstand: /systemzuteilung/?status=offen, ?hinweis=mit, ?bedarf=1, ?suche=Annahme. Unbekannte Werte fallen weg. */
export function filterAusAdresse(search: string): Partial<Filter> {
  const p = new URLSearchParams(search);
  const status = p.get("status");
  const hinweis = p.get("hinweis");
  const posten = p.get("posten");
  const suche = p.get("suche")?.trim();
  return {
    ...(suche ? { suche } : {}),
    ...(posten && (POSTEN as readonly string[]).includes(posten) ? { posten: posten as Posten } : {}),
    ...(status && ["ok", "offen", "Zukauf"].includes(status) ? { status } : {}),
    ...(hinweis && ["mit", "rot", "gelb", "ohne"].includes(hinweis) ? { hinweis: hinweis as Filter["hinweis"] } : {}),
    ...(p.get("bedarf") === "1" ? { bedarf: true } : {}),
  };
}

/** imBedarf: Komponenten in der Produktionsliste der Saison; fehlt die Menge (nicht geladen), filtert «bedarf» nicht. */
export function filtern(zeilen: Zuteilung[], hinweise: Map<string, Hinweis[]>, f: Filter, imBedarf?: Set<string> | null): Zuteilung[] {
  const suche = f.suche.trim().toLocaleLowerCase("de-CH");
  return zeilen.filter((z) => {
    const h = hinweise.get(z.id ?? "") ?? [];
    if (f.kategorie && z.kategorie !== f.kategorie) return false;
    if (f.status && z.status !== f.status) return false;
    if (f.posten && postenAus(z.posten) !== f.posten) return false;
    if (f.bedarf && imBedarf && !imBedarf.has(z.id ?? "")) return false;
    if (f.hinweis === "ohne" && h.length) return false;
    if (f.hinweis === "mit" && !h.length) return false;
    if ((f.hinweis === "rot" || f.hinweis === "gelb") && !h.some((x) => x.farbe === f.hinweis)) return false;
    // Suche in Name und Bemerkung, z.B. «Annahme» findet alle angenommenen Zuteilungen.
    if (suche && ![z.name, z.bemerkung].some((t) => (t ?? "").toLocaleLowerCase("de-CH").includes(suche))) return false;
    return true;
  });
}

export function hinweiseNachKomponente(hinweise: Hinweis[]): Map<string, Hinweis[]> {
  const m = new Map<string, Hinweis[]>();
  for (const h of hinweise) if (h.komponente_id) m.set(h.komponente_id, [...(m.get(h.komponente_id) ?? []), h]);
  return m;
}

/** Reihenfolge wie die Kategorienblätter der Excel: Kategorie nach Stammtabelle, dann Excel-Zeile. */
export function sortieren(zeilen: Zuteilung[], kategorien: string[]): Zuteilung[] {
  const rang = (k: string | null) => {
    const i = kategorien.indexOf(k ?? "");
    return i < 0 ? kategorien.length : i;
  };
  return [...zeilen].sort((a, b) => rang(a.kategorie) - rang(b.kategorie) || (a.quelle_zeile ?? 0) - (b.quelle_zeile ?? 0));
}

/** Postgres-Fehler der Prüfungen verständlich machen. */
export function fehlertext(e: { message: string; code?: string }): string {
  if (e.code === "23514" && /lager_tage_check/.test(e.message)) return "Lagerung Tage: ab 1 Tag, oder leer lassen.";
  if (e.code === "23514" && /lager_trocken_check/.test(e.message)) return "Economat (trocken, bis 18 °C) geht nicht zusammen mit 0–2 °C oder TK.";
  if (e.code === "22003") return "Zahl zu gross.";
  if (e.code === "23514" && /name_check/.test(e.message)) return "Name darf nicht leer sein.";
  if (e.code === "23514" && /posten_check/.test(e.message)) return "Posten: Küche oder Patisserie wählen.";
  if (e.code === "23514" && /cf_stufe_check/.test(e.message)) return "CF-Stufe muss zwischen 0 und 5 liegen.";
  return fehlerText(e);
}

type Anzeige = Pick<Zuteilung, "status" | "nur_vor_ort">;

/** Leeres Feld: «–» wenn es nicht zutrifft (nur vor Ort, bzw. Zukauf ohne eigene Produktion), sonst [Platzhalter] (noch nicht erfasst). */
export function leerAnzeige(z: Anzeige, feld: "Produktion" | "Lagerung" | "Regeneration" | "CF"): string {
  if (z.nur_vor_ort) return "–";
  if (feld === "Produktion" && z.status === "Zukauf") return "–";
  return `[${feld}]`;
}

/** Haltbarkeit wie in der Tabelle: Tage, «vor Ort», «–» bei Zukauf oder [Haltbarkeit] wenn noch offen. */
export function haltbarkeitText(z: Anzeige & Pick<Zuteilung, "haltbarkeit_tage">): string {
  if (z.haltbarkeit_tage !== null) return `${z.haltbarkeit_tage} Tage`;
  if (z.nur_vor_ort) return "vor Ort";
  return z.status === "offen" ? "[Haltbarkeit]" : "–";
}

export type Bedingung = { spalte: keyof KomponenteUpdate; op: "eq" | "is"; wert: string | number | boolean | null };

const arrayLiteral = (a: string[]) => `{${a.map((x) => `"${x.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`).join(",")}}`;

/**
 * Optimistische Sperre: gespeichert wird nur, wenn die bearbeitbaren Felder in der Datenbank noch
 * dem Stand beim Öffnen entsprechen. Sonst liefert das Update 0 Zeilen und die App lädt neu.
 */
export function sperreAus(z: Zuteilung): Bedingung[] {
  const b: Bedingung[] = [
    { spalte: "name", op: "eq", wert: z.name ?? "" },
    { spalte: "ab_lager", op: "eq", wert: !!z.ab_lager },
    { spalte: "sauce_etikett", op: "eq", wert: !!z.sauce_etikett },
    { spalte: "kategorie", op: "eq", wert: z.kategorie ?? "" },
    { spalte: "posten", op: "eq", wert: postenAus(z.posten) },
    { spalte: "produktion", op: "eq", wert: arrayLiteral(z.produktion ?? []) },
    { spalte: "regeneration", op: "eq", wert: arrayLiteral(z.regeneration ?? []) },
    { spalte: "lager_0_2", op: "eq", wert: !!z.lager_0_2 },
    { spalte: "lager_tk", op: "eq", wert: !!z.lager_tk },
    { spalte: "lager_trocken", op: "eq", wert: !!z.lager_trocken },
  ];
  for (const spalte of ["lager_tage", "cf_stufe", "bemerkung", "stueck_g"] as const) {
    const w = z[spalte] ?? null;
    b.push(w === null ? { spalte, op: "is", wert: null } : { spalte, op: "eq", wert: w });
  }
  return b;
}

/**
 * Mehrfachauswahl «Posten setzen»: nur die gewählten Komponenten, die noch einen anderen Posten haben.
 * Die übrigen Komponenten desselben Produkts stellt der Trigger komponente_posten_nach mit um.
 */
export function postenWechsel(zeilen: Zuteilung[], gewaehlt: Set<string>, posten: Posten): string[] {
  return zeilen.flatMap((z) => (z.id && gewaehlt.has(z.id) && postenAus(z.posten) !== posten ? [z.id] : []));
}
