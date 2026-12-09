// Scannen, Stufe «Etiketten löschen» (Wunsch Dominik 09.12.2026): zu viel gedruckte Etiketten von nicht
// produzierten Beuteln scannen, vormerken und zusammen ausbuchen. Gebucht wird mit einheit_ausbuchen und
// dem Grund «nicht produziert»; die Datenbank prüft Zustand und Recht nochmals. Hier nur Liste und Texte.
import { formatMenge, formatZahl } from "./format";
import type { Einheit } from "./lager";
import type { ScanAntwort } from "./packliste";

/** Grund, mit dem die Stufe ausbucht. Ware entsorgen (abgelaufen, beschädigt, Qualität) bleibt auf der Seite «Lager». */
export const LOESCH_GRUND = "nicht produziert";

export type Vorgemerkt = {
  seriennummer: string;
  produkt: string;
  produkt_code: string;
  menge: number | null;
  einheit: string | null;
  verbrauchen_bis: string | null;
  /** Meldung der Datenbank, wenn das Ausbuchen dieses Beutels abgelehnt wurde. */
  fehler?: string;
};

type Gefunden = Pick<Einheit, "seriennummer" | "zustand" | "produkt" | "produkt_code" | "menge" | "einheit" | "verbrauchen_bis" | "entsorgt_grund">;

/** «1 Etikett» oder «12 Etiketten». */
export const etikettenText = (n: number): string => `${formatZahl(n)} ${n === 1 ? "Etikett" : "Etiketten"}`;

/**
 * Gescanntes Etikett vormerken. Vorgemerkt wird nur ein Beutel, der im Lager liegt: Was in einer Kiste liegt,
 * verbraucht oder schon ausgebucht ist, lehnt auch die Datenbank ab.
 */
export function vormerken(liste: Vorgemerkt[], seriennummer: string, e: Gefunden | null): { liste: Vorgemerkt[]; antwort: ScanAntwort } {
  const serie = seriennummer.trim().toUpperCase();
  const nein = (ergebnis: string, farbe: "gelb" | "rot", meldung: string) => ({ liste, antwort: { ergebnis, farbe, meldung } });
  if (!e) return nein("unbekannt", "rot", `Beutel ${serie} gibt es nicht.`);
  if (liste.some((v) => v.seriennummer === serie)) return nein("schon_vorgemerkt", "gelb", `Beutel ${serie} ist schon vorgemerkt.`);
  if (e.zustand === "entsorgt") return nein("schon_ausgebucht", "gelb", `Beutel ${serie} ist schon ausgebucht${e.entsorgt_grund ? ` (${e.entsorgt_grund})` : ""}.`);
  if (e.zustand === "in_kiste") return nein("in_kiste", "rot", `Beutel ${serie} liegt in einer Kiste: zuerst auspacken.`);
  if (e.zustand !== "im_lager") return nein("nicht_im_lager", "rot", `Beutel ${serie} ist nicht im Lager (Zustand: ${(e.zustand ?? "unbekannt").replace("_", " ")}).`);
  const neu: Vorgemerkt = {
    seriennummer: serie,
    produkt: e.produkt ?? "[Produkt]",
    produkt_code: e.produkt_code ?? "",
    menge: e.menge,
    einheit: e.einheit,
    verbrauchen_bis: e.verbrauchen_bis,
  };
  const alle = [...liste, neu];
  return {
    liste: alle,
    antwort: { ergebnis: "vorgemerkt", farbe: "gruen", meldung: `${neu.produkt} · ${formatMenge(neu.menge, neu.einheit)} vorgemerkt. ${etikettenText(alle.length)} zum Löschen.` },
  };
}

export type ProduktSumme = { id: string; produkt: string; produkt_code: string; beutel: number; menge: string };

/** Vorgemerkte Etiketten pro Produkt und Einheit, nach Produktname. */
export function proProdukt(liste: Vorgemerkt[]): ProduktSumme[] {
  const m = new Map<string, { produkt: string; produkt_code: string; einheit: string | null; beutel: number; menge: number }>();
  for (const v of liste) {
    const id = `${v.produkt_code}|${v.produkt}|${v.einheit ?? ""}`;
    const s = m.get(id) ?? { produkt: v.produkt, produkt_code: v.produkt_code, einheit: v.einheit, beutel: 0, menge: 0 };
    s.beutel += 1;
    s.menge += v.menge ?? 0;
    m.set(id, s);
  }
  return [...m.entries()]
    .map(([id, s]) => ({ id, produkt: s.produkt, produkt_code: s.produkt_code, beutel: s.beutel, menge: formatMenge(Math.round(s.menge * 1000) / 1000, s.einheit) }))
    .sort((a, b) => a.produkt.localeCompare(b.produkt, "de-CH") || a.id.localeCompare(b.id));
}

/** «Orecchiette 50, Penne 2» für die Rückfrage. */
export const kurzText = (liste: Vorgemerkt[]): string => proProdukt(liste).map((p) => `${p.produkt} ${formatZahl(p.beutel)}`).join(", ");

/**
 * Ergebnis nach dem Ausbuchen: Was die Datenbank gebucht hat, fällt aus der Liste; was sie abgelehnt hat,
 * bleibt mit ihrer Meldung stehen.
 */
export function loeschErgebnis(liste: Vorgemerkt[], abgelehnt: Map<string, string>): { liste: Vorgemerkt[]; antwort: ScanAntwort } {
  const rest = liste.filter((v) => abgelehnt.has(v.seriennummer)).map((v) => ({ ...v, fehler: abgelehnt.get(v.seriennummer) }));
  const gebucht = liste.length - rest.length;
  if (!rest.length) return { liste: [], antwort: { ergebnis: "geloescht", farbe: "gruen", meldung: `${etikettenText(gebucht)} gelöscht (${LOESCH_GRUND}). Etiketten wegwerfen.` } };
  const erste = rest[0].fehler ?? "";
  return {
    liste: rest,
    antwort: {
      ergebnis: gebucht ? "teilweise" : "fehler",
      farbe: gebucht ? "gelb" : "rot",
      meldung: gebucht ? `${etikettenText(gebucht)} gelöscht, ${formatZahl(rest.length)} nicht: ${erste}` : `Nicht gelöscht: ${erste}`,
    },
  };
}
