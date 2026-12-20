// Wächter: merkt, wenn der Dienst hängt oder der Rechner aus dem Ruhezustand kommt.
//
// Nach dem Ruhezustand sind die Verbindungen zur Datenbank oft tot, ohne dass ein Fehler kommt; eine Abfrage kann dann
// ewig warten. Statt das im Detail zu reparieren, beendet sich der Dienst in beiden Fällen, und der Autostart
// (launchd auf dem Mac, Aufgabenplanung auf dem PC) startet ihn sauber neu.

export function erstelleWaechter({ pruefMs = 15_000, haengtMs = 180_000, schlafMs = 60_000, jetzt = () => Date.now() } = {}) {
  let lebendig = jetzt();
  let letztePruefung = jetzt();
  return {
    pruefMs,
    /** Nach jeder abgeschlossenen Runde aufrufen (auch wenn sie mit Fehler endete). */
    runde() {
      lebendig = jetzt();
    },
    /** Gibt den Grund für einen Neustart zurück, sonst null. */
    pruefen() {
      const t = jetzt();
      const luecke = t - letztePruefung;
      letztePruefung = t;
      if (luecke > pruefMs + schlafMs) return "Rechner war im Ruhezustand";
      if (t - lebendig > haengtMs) return `seit ${Math.round((t - lebendig) / 60_000)} Minuten keine Runde fertig (hängt)`;
      return null;
    },
  };
}
