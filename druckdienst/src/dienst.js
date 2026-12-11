// Ablauf des Druckdienstes, ohne Netzwerk-Details: Datenbank und Drucker werden übergeben (testbar).
//
// Pro Runde:
//  1. Drucker-Zustand abfragen. Ist er nicht erreichbar oder nicht bereit (Etiketten leer, Kopf offen, Pause …),
//     wird kein Auftrag geholt: die Aufträge bleiben offen und werden gedruckt, sobald der Drucker wieder bereit ist.
//     Die App sieht den Grund im Lebenszeichen.
//  2. Offene Aufträge nacheinander holen, senden, Ergebnis melden.
//  3. Lebenszeichen jede Minute und sobald sich die Meldung ändert.

export const VERSION = "1.1.0";

export function erstelleDienst({ db, drucker, log = () => {}, rechner = "", druckerName = "", jetzt = () => Date.now() }) {
  let letzteMeldung;
  let letztesLebenszeichen = 0;

  async function lebenszeichen(meldung) {
    if (meldung === letzteMeldung && jetzt() - letztesLebenszeichen < 60_000) return;
    await db.lebenszeichen({ rechner, drucker: druckerName, version: VERSION, meldung });
    if (meldung !== letzteMeldung) log(meldung ? `Hinweis: ${meldung}` : "Drucker bereit");
    letzteMeldung = meldung;
    letztesLebenszeichen = jetzt();
  }

  /** Eine Runde. Gibt die Anzahl gedruckter Etiketten zurück. */
  async function runde() {
    let meldung = null;
    try {
      const z = await drucker.zustand();
      if (z.probleme.length) meldung = z.probleme.join(", ");
    } catch (e) {
      meldung = e.message;
    }
    await lebenszeichen(meldung);
    if (meldung) return 0;

    let gedruckt = 0;
    for (;;) {
      const auftrag = await db.auftragHolen();
      if (!auftrag) break;
      try {
        await drucker.drucken(auftrag.zpl);
      } catch (e) {
        await db.ergebnisMelden(auftrag.id, false, e.message);
        log(`Fehler bei Auftrag ${auftrag.id}: ${e.message}`);
        // Nach einem Sendefehler nicht weiter versuchen; nächste Runde prüft zuerst den Drucker.
        break;
      }
      // Fällt die Datenbank genau hier aus, bleibt der Auftrag «in Arbeit» und wird nach 2 Minuten zum Fehler
      // «prüfen, ob gedruckt» – nie doppelt gedruckt.
      await db.ergebnisMelden(auftrag.id, true, null);
      gedruckt++;
      log(`Gedruckt: Auftrag ${auftrag.id}`);
    }
    return gedruckt;
  }

  return { runde, lebenszeichen };
}
