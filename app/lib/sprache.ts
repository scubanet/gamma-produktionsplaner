/**
 * Spracheingabe über die Spracherkennung des Browsers (Web Speech API; Safari ab iPadOS 14.5 und Chrome mit Präfix «webkit»).
 * Kein eigener Dienst und kein Schlüssel. Die Aufnahme verarbeitet der Browser (Safari: Apple, Chrome: Google);
 * der Planer bekommt nur den Text.
 */

type Ergebnis = { readonly length: number; readonly [i: number]: { readonly [i: number]: { transcript: string } } };
type Erkennung = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { results: Ergebnis }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type ErkennungKlasse = new () => Erkennung;

function klasse(): ErkennungKlasse | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: ErkennungKlasse; webkitSpeechRecognition?: ErkennungKlasse };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const spracheVerfuegbar = () => klasse() !== null;

const TASTATUR = "Oder ins Suchfeld tippen und das Mikrofon der Tastatur benutzen.";

/** Meldung zum Fehlercode der Erkennung; null, wenn es nichts zu sagen gibt (selbst abgebrochen). */
export function fehlerText(code: string): string | null {
  switch (code) {
    case "aborted":
      return null;
    case "no-speech":
      return "Nichts gehört. Nochmals aufs Mikrofon tippen und sprechen.";
    case "not-allowed":
      return `Das Mikrofon ist für den Planer nicht freigegeben. In den Einstellungen des Browsers erlauben. ${TASTATUR}`;
    case "service-not-allowed":
      return `Die Spracherkennung ist auf diesem Gerät ausgeschaltet. Am iPad: Einstellungen › Allgemein › Tastatur › Diktierfunktion einschalten. ${TASTATUR}`;
    case "audio-capture":
      return "Kein Mikrofon gefunden.";
    case "network":
      return "Die Spracherkennung braucht Internet. Verbindung prüfen und nochmals versuchen.";
    default:
      return `Die Spracherkennung geht hier nicht. ${TASTATUR}`;
  }
}

/**
 * Hört einen Satz lang zu. text() kommt laufend mit dem bisher Erkannten, ende() genau einmal (mit Meldung oder null).
 * Muss direkt aus einem Antippen heraus gestartet werden. fertig(): letzter Text kommt noch; abbrechen(): nichts kommt mehr.
 */
export function zuhoeren(an: { text: (t: string) => void; ende: (fehler: string | null) => void }) {
  let laeuft = true;
  let erkennung: Erkennung | null = null;
  const beenden = (fehler: string | null) => {
    if (!laeuft) return;
    laeuft = false;
    an.ende(fehler);
  };
  const starten = (sprache: string) => {
    const K = klasse();
    if (!K) return beenden(fehlerText(""));
    const e = new K();
    erkennung = e;
    e.lang = sprache;
    e.continuous = false;
    e.interimResults = true;
    let gehoert = false;
    e.onresult = (ev) => {
      if (!laeuft || erkennung !== e) return;
      // Safari meldet «isFinal» nicht zuverlässig: immer den ganzen bisherigen Text nehmen.
      const t = Array.from({ length: ev.results.length }, (_, i) => ev.results[i][0].transcript).join(" ").replace(/\s+/g, " ").trim();
      if (!t) return;
      gehoert = true;
      an.text(t);
    };
    e.onerror = (ev) => {
      if (erkennung !== e) return;
      // Schweizer Hochdeutsch fehlt auf dem Gerät: mit Deutsch weiter.
      if (ev.error === "language-not-supported" && sprache !== "de-DE") return starten("de-DE");
      beenden(fehlerText(ev.error));
    };
    e.onend = () => {
      if (erkennung === e) beenden(gehoert ? null : fehlerText("no-speech"));
    };
    try {
      e.start();
    } catch {
      beenden(fehlerText(""));
    }
  };
  starten("de-CH");
  return {
    fertig: () => erkennung?.stop(),
    abbrechen: () => {
      laeuft = false;
      erkennung?.abort();
    },
  };
}
