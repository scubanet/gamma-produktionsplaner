// Verbindung zum Zebra-Drucker über den Rohdaten-Port (9100): Zustand abfragen (~HS) und ZPL senden.
import net from "node:net";

const STX = 0x02;
const ETX = 0x03;

/**
 * Liest die Antwort auf ~HS (Host Status): drei Zeilen, je zwischen STX und ETX.
 * Zeile 1: aaa,b,c,dddd,eee,f,g,h,iii,j,k,l  (b = Papier aus, c = Pause, k = zu kalt, l = zu heiss)
 * Zeile 2: mmm,n,o,p,q,...                    (o = Druckkopf offen, p = Farbband aus)
 * Gibt eine Liste der Probleme in Klartext zurück; leer heisst druckbereit oder Zustand unbekannt (gelesen: false).
 */
export function zustandLesen(antwort) {
  const zeilen = [];
  let start = -1;
  for (let i = 0; i < antwort.length; i++) {
    if (antwort[i] === STX) start = i + 1;
    else if (antwort[i] === ETX && start >= 0) {
      zeilen.push(antwort.subarray(start, i).toString("latin1").split(","));
      start = -1;
    }
  }
  // Keine oder unvollständige Antwort (z.B. Drucker ohne ~HS): Zustand unbekannt, Druck nicht sperren.
  if (zeilen.length < 2) return { gelesen: false, probleme: [] };
  const [z1, z2] = zeilen;
  const probleme = [];
  if (z1[1] === "1") probleme.push("Etiketten leer");
  if (z2[2] === "1") probleme.push("Druckkopf offen");
  if (z2[3] === "1") probleme.push("Farbband leer");
  if (z1[2] === "1") probleme.push("Drucker pausiert");
  if (z1[10] === "1") probleme.push("Druckkopf zu kalt");
  if (z1[11] === "1") probleme.push("Druckkopf zu heiss");
  return { gelesen: true, probleme };
}

function verbinden(host, port, timeoutMs) {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host, port });
    const fehler = (e) => { socket.destroy(); reject(e); };
    socket.setTimeout(timeoutMs, () => fehler(new Error(`Drucker ${host}:${port} antwortet nicht (Zeitüberschreitung)`)));
    socket.once("error", (e) => fehler(new Error(`Drucker ${host}:${port} nicht erreichbar (${e.code ?? e.message})`)));
    socket.once("connect", () => resolve(socket));
  });
}

/** Fragt den Zustand ab. Wirft, wenn der Drucker nicht erreichbar ist. */
export async function zustand({ host, port = 9100, timeoutMs = 4000 }) {
  const socket = await verbinden(host, port, timeoutMs);
  return new Promise((resolve, reject) => {
    let daten = Buffer.alloc(0);
    let fertig = false;
    const ende = (wert, fehler) => {
      if (fertig) return;
      fertig = true;
      socket.destroy();
      if (fehler) reject(fehler); else resolve(wert);
    };
    // Verbindung steht, aber keine Antwort: Zustand unbekannt, nicht sperren.
    socket.setTimeout(timeoutMs, () => ende(zustandLesen(daten)));
    socket.on("error", (e) => ende(null, new Error(`Verbindung zum Drucker abgebrochen (${e.code ?? e.message})`)));
    socket.on("data", (teil) => {
      daten = Buffer.concat([daten, teil]);
      const etx = daten.filter((b) => b === ETX).length;
      if (etx >= 3) ende(zustandLesen(daten));
    });
    socket.on("close", () => ende(zustandLesen(daten)));
    socket.write("~HS");
  });
}

/** Sendet den ZPL-Text (UTF-8) und wartet, bis er beim Drucker abgegeben ist. */
export async function drucken({ host, port = 9100, timeoutMs = 10000 }, zpl) {
  const socket = await verbinden(host, port, timeoutMs);
  return new Promise((resolve, reject) => {
    socket.once("error", (e) => reject(new Error(`Senden an den Drucker fehlgeschlagen (${e.code ?? e.message})`)));
    socket.end(Buffer.from(zpl, "utf8"), () => {
      socket.destroy();
      resolve();
    });
  });
}

/** Probeetikett 100 × 50 mm ohne Datenbank: Rahmen, Text mit Umlauten, QR-Code. */
export function probeZpl(jetzt = new Date()) {
  const datum = jetzt.toLocaleString("de-CH", { timeZone: "Europe/Zurich" });
  return [
    "^XA^CI28^PW832^LL400^LH16,0",
    "^FO8,8^GB784,384,4^FS",
    "^FO24,24^A0N,24,24^FDGAMMA CATERING^FS",
    "^FO24,56^A0N,64,64^FDProbedruck^FS",
    "^FO24,122^GB752,3,3^FS",
    "^FO24,150^A0N,26,26^FDÄÖÜ äöü °C · 0-2 °C^FS",
    `^FO24,188^A0N,26,26^FD${datum}^FS`,
    "^FO24,226^A0N,24,24^FDRand 1 mm, Linie 3 mm vom Rand^FS",
    "^FO395,262^GB240,104,104^FS",
    "^FO409,272^A0N,22,22^FR^FDVERBRAUCHEN BIS^FS",
    "^FO409,300^A0N,46,46^FR^FD31.12.2026^FS",
    "^FO650,196^BQN,2,4^FDQA,https://gamma.atoll-os.com/e/?p=0&s=PROBE^FS",
    "^FO600,360^FB190,1,0,C^A0N,20,20^FDP0000 · PROBE^FS",
    "^PQ1^XZ",
  ].join("\n");
}
