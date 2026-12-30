"use client";

import { useEffect, useEffectEvent, useSyncExternalStore } from "react";

// Zwischenspeicher für schnelle Seiten (30.12.2026): Beim Öffnen steht sofort der zuletzt geladene Stand da, die
// Abfrage läuft wie bisher und ersetzt ihn. Der gemerkte Stand füllt nur, was noch leer ist, und überschreibt nie frisch
// Geladenes. Er liegt im Gerät (Arbeitsspeicher und IndexedDB), getrennt nach Benutzer und Version der App, und wird
// beim Abmelden gelöscht. Bewusst pro Seite und nicht für alle Abfragen: nach dem Speichern liest die App immer frisch.

/** Älteres wird nicht mehr gezeigt: dann lieber kurz warten als alte Mengen lesen. */
export const HOECHSTENS = 24 * 60 * 60 * 1000;
const VERSION = process.env.NEXT_PUBLIC_VERSION || "lokal";

export type Eintrag<T = unknown> = { zeit: number; wert: T };
export type Ablage = {
  lesen(schluessel: string): Promise<Eintrag | undefined>;
  schreiben(schluessel: string, e: Eintrag): Promise<void>;
  /** Alles löschen, was `behalten` ablehnt. */
  raeumen(behalten: (schluessel: string, e: Eintrag) => boolean): Promise<void>;
};

const fertig = <T,>(r: IDBRequest<T>) =>
  new Promise<T>((ok, nein) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => nein(r.error);
  });

function indexedDbAblage(): Ablage {
  let db: Promise<IDBDatabase> | null = null;
  const lager = async (art: IDBTransactionMode) => {
    db ??= (() => {
      const r = indexedDB.open("gamma.zwischenspeicher", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("seiten");
      return fertig(r);
    })();
    return (await db).transaction("seiten", art).objectStore("seiten");
  };
  return {
    lesen: async (s) => fertig((await lager("readonly")).get(s) as IDBRequest<Eintrag | undefined>),
    schreiben: async (s, e) => void (await fertig((await lager("readwrite")).put(e, s))),
    raeumen: async (behalten) => {
      const r = (await lager("readwrite")).openCursor();
      await new Promise<void>((ok, nein) => {
        r.onerror = () => nein(r.error);
        r.onsuccess = () => {
          const c = r.result;
          if (!c) return ok();
          if (!behalten(String(c.key), c.value as Eintrag)) c.delete();
          c.continue();
        };
      });
    },
  };
}

/** Kern ohne React, mit austauschbarer Ablage (Tests). Fehler der Ablage (privates Fenster, voll) bleiben ohne Folgen. */
export function zwischenspeicher(ablage: Ablage, uhr: () => number = Date.now) {
  const speicher = new Map<string, Eintrag & { nr: number }>();
  let benutzer: string | null = null;
  let zaehler = 0;
  const voll = (b: string, s: string) => `${b}|${VERSION}|${s}`;
  const gilt = (e: Eintrag | undefined) => !!e && uhr() - e.zeit < HOECHSTENS;

  return {
    /** Angemeldeten Benutzer setzen; ein anderer oder keiner löscht alles Fremde. */
    fuer(id: string | null) {
      if (id === benutzer && id !== null) return;
      benutzer = id;
      speicher.clear();
      const vorne = id === null ? null : voll(id, "");
      ablage.raeumen((s, e) => vorne !== null && s.startsWith(vorne) && gilt(e)).catch(() => undefined);
    },
    /** Alles löschen, z. B. wenn sich die Stufe geändert hat. */
    leeren() {
      speicher.clear();
      ablage.raeumen(() => false).catch(() => undefined);
    },
    async lesen<T>(s: string): Promise<Eintrag<T> | undefined> {
      const b = benutzer;
      if (b === null) return undefined;
      const da = speicher.get(s);
      if (da) return gilt(da) ? (da as unknown as Eintrag<T>) : undefined;
      const e = await ablage.lesen(voll(b, s)).catch(() => undefined);
      if (b !== benutzer) return undefined;
      // Inzwischen frisch geladen: das gilt.
      const neu = speicher.get(s) ?? e;
      if (!neu || !gilt(neu)) return undefined;
      if (!speicher.has(s)) speicher.set(s, { ...neu, nr: 0 });
      return neu as Eintrag<T>;
    },
    /** Gemerktes nach einer Änderung auf dem Gerät anpassen (Häkchen); die Uhrzeit des Stands bleibt. */
    nachfuehren<T>(s: string, aendern: (alt: T) => T) {
      const da = speicher.get(s);
      if (!da || benutzer === null) return;
      const neu = { ...da, wert: aendern(da.wert as T) };
      speicher.set(s, neu);
      ablage.schreiben(voll(benutzer, s), { zeit: neu.zeit, wert: neu.wert }).catch(() => undefined);
    },
    /** Ergebnis eines Abrufs merken und durchreichen. Ein früher gestarteter Abruf überschreibt keinen späteren. */
    async merken<T>(s: string, abruf: Promise<T>): Promise<T> {
      const nr = ++zaehler;
      const b = benutzer;
      const wert = await abruf;
      if (b !== null && b === benutzer && wert !== undefined && (speicher.get(s)?.nr ?? 0) < nr) {
        const zeit = uhr();
        speicher.set(s, { zeit, wert, nr });
        ablage.schreiben(voll(b, s), { zeit, wert }).catch(() => undefined);
      }
      return wert;
    },
  };
}

const KEINE_ABLAGE: Ablage = { lesen: async () => undefined, schreiben: async () => undefined, raeumen: async () => undefined };
const eigener = zwischenspeicher(typeof indexedDB === "undefined" ? KEINE_ABLAGE : indexedDbAblage());
export const zwischenspeicherFuer = eigener.fuer;
export const zwischenspeicherLeeren = eigener.leeren;
export const nachfuehren = eigener.nachfuehren;

/** Welche Seite gerade einen gemerkten Stand zeigt, für den Hinweis in <AuffrischHinweis>. */
export type AlterStand = { zeit: number; fehler: boolean };
const gezeigt = new Map<string, AlterStand>();
const hoerer = new Set<() => void>();
let aeltester: AlterStand | null = null;
function gezeigtSetzen(s: string, a: AlterStand | null) {
  if (a) gezeigt.set(s, a);
  else if (!gezeigt.delete(s)) return;
  aeltester = [...gezeigt.values()].sort((x, y) => Number(y.fehler) - Number(x.fehler) || x.zeit - y.zeit)[0] ?? null;
  for (const h of hoerer) h();
}
export const useAlterStand = () =>
  useSyncExternalStore(
    (h) => {
      hoerer.add(h);
      return () => void hoerer.delete(h);
    },
    () => aeltester,
    () => null,
  );

/** Abruf einer Seite merken. Gibt das Ergebnis (oder den Fehler) unverändert weiter. */
export function merken<T>(schluessel: string, abruf: Promise<T>): Promise<T> {
  return eigener.merken(schluessel, abruf).then(
    (w) => {
      gezeigtSetzen(schluessel, null);
      return w;
    },
    (e) => {
      const g = gezeigt.get(schluessel);
      if (g) gezeigtSetzen(schluessel, { ...g, fehler: true });
      throw e;
    },
  );
}

/**
 * Gemerkten Stand beim Öffnen (und bei neuem Schlüssel) holen. `anwenden` darf nur Leeres füllen:
 * `setDaten((alt) => alt ?? g)`. Vor dem Effekt mit dem Abruf aufrufen.
 */
export function useGemerkt<T>(schluessel: string | null, anwenden: (gemerkt: T) => void) {
  const zeigen = useEffectEvent(anwenden);
  useEffect(() => {
    if (schluessel === null) return;
    let ab = false;
    const start = Date.now();
    void eigener.lesen<T>(schluessel).then((e) => {
      if (ab || !e) return;
      if (e.zeit < start) gezeigtSetzen(schluessel, { zeit: e.zeit, fehler: false });
      zeigen(e.wert);
    });
    return () => {
      ab = true;
      gezeigtSetzen(schluessel, null);
    };
  }, [schluessel]);
}
