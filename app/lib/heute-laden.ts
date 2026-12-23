// Laden der Liste «Heute» ohne Überlast (Prüfung 23.12.2026): Jedes Häkchen lud die ganze Liste neu, bei schnellem
// Abhaken liefen mehrere schwere Abfragen gleichzeitig. Jetzt läuft pro Tag höchstens eine, und nach einem Häkchen
// wird erst nachgeladen, wenn kurz nichts mehr angetippt wurde.

/** So lange nach dem letzten Häkchen wird gewartet, bis die Liste neu lädt. */
export const NACHLADEN_NACH = 4000;

/** Zeitpunkt zum Vergleichen von Abruf und Häkchen. */
export const jetzt = () => Date.now();

/**
 * Höchstens ein Abruf pro Tag gleichzeitig. Kommt während eines Abrufs ein weiterer Wunsch dazu, läuft danach genau
 * einer nach (mit «frisch», z. B. nach dem Verschieben) oder keiner (Minutentakt: der laufende reicht).
 */
export function einzelnLaden(): (tag: string, frisch: boolean, holen: () => Promise<void>) => Promise<void> {
  const laeuft = new Map<string, { fertig: Promise<void>; nochmals: boolean }>();
  return (tag, frisch, holen) => {
    const da = laeuft.get(tag);
    if (da) {
      da.nochmals ||= frisch;
      return da.fertig;
    }
    const eintrag = { fertig: Promise.resolve(), nochmals: false };
    laeuft.set(tag, eintrag);
    eintrag.fertig = (async () => {
      try {
        do {
          eintrag.nochmals = false;
          await holen();
        } while (eintrag.nochmals);
      } finally {
        laeuft.delete(tag);
      }
    })();
    return eintrag.fertig;
  };
}

/**
 * Geladene Zeilen übernehmen, ausser dort, wo das Gerät schon weiter ist: Zeilen, die gerade gespeichert werden oder
 * erst nach dem Start des Abrufs gespeichert wurden, behalten ihren angetippten Stand (sonst springt das Häkchen zurück).
 */
export function uebernehmen<Z extends { schluessel: string }>(neu: Z[], alt: Z[] | undefined, gestartet: number, speichert: Set<string>, gespeichert: Map<string, number>): Z[] {
  return neu.map((z) => (speichert.has(z.schluessel) || (gespeichert.get(z.schluessel) ?? -1) >= gestartet ? (alt?.find((a) => a.schluessel === z.schluessel) ?? z) : z));
}
