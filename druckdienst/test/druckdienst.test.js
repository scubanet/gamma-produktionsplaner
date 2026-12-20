// Tests gegen einen nachgebauten Drucker (lokaler TCP-Port) und eine nachgebaute Datenbank.
import { test } from "node:test";
import assert from "node:assert/strict";
import net from "node:net";
import { drucken, probeZpl, zustand, zustandLesen } from "../src/drucker.js";
import { erstelleDienst } from "../src/dienst.js";

const STX = "\x02";
const ETX = "\x03\r\n";
// Antwort eines bereiten ZD621 auf ~HS (Felder wie im ZPL-Handbuch).
const hs = ({ papier = "0", pause = "0", kopf = "0", band = "0" } = {}) =>
  `${STX}030,${papier},${pause},0400,000,0,0,0,000,0,0,0${ETX}` +
  `${STX}000,0,${kopf},${band},1,2,6,0,00000000,1,000${ETX}` +
  `${STX}1234,0${ETX}`;

/** Nachgebauter Zebra: beantwortet ~HS, sammelt alles andere als gedruckte Daten. */
async function nachgebauterDrucker(zustandText = hs()) {
  const empfangen = [];
  const server = net.createServer((s) => {
    let daten = "";
    s.on("data", (d) => {
      daten += d.toString("utf8");
      if (daten.includes("~HS")) {
        s.write(zustandText);
        daten = daten.replace("~HS", "");
      }
    });
    s.on("end", () => {
      if (daten) empfangen.push(daten);
      s.end();
    });
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  return { ziel: { host: "127.0.0.1", port: server.address().port, timeoutMs: 1000 }, empfangen, schliessen: () => server.close() };
}

function nachgebauteDb(auftraege) {
  const offen = [...auftraege];
  const meldungen = [];
  const ergebnisse = [];
  return {
    meldungen,
    ergebnisse,
    async lebenszeichen(l) { meldungen.push(l.meldung); },
    async auftragHolen() { return offen.shift() ?? null; },
    async ergebnisMelden(id, ok, fehler) { ergebnisse.push({ id, ok, fehler }); },
  };
}

test("liest den Zustand: bereit", () => {
  assert.deepEqual(zustandLesen(Buffer.from(hs(), "latin1")), { gelesen: true, probleme: [] });
});

test("liest den Zustand: Etiketten leer, Farbband leer, Kopf offen, Pause", () => {
  const z = zustandLesen(Buffer.from(hs({ papier: "1", band: "1", kopf: "1", pause: "1" }), "latin1"));
  assert.deepEqual(z.probleme, ["Etiketten leer", "Druckkopf offen", "Farbband leer", "Drucker pausiert"]);
});

test("unvollständige Antwort: Zustand unbekannt, Druck wird nicht gesperrt", () => {
  assert.deepEqual(zustandLesen(Buffer.from("xyz")), { gelesen: false, probleme: [] });
});

test("Drucker ohne Antwort auf ~HS: Zustand unbekannt, Etikett wird trotzdem gesendet", async () => {
  const d = await nachgebauterDrucker("");
  try {
    assert.deepEqual(await zustand(d.ziel), { gelesen: false, probleme: [] });
  } finally {
    d.schliessen();
  }
});

test("fragt den Zustand über TCP ab und sendet ZPL in UTF-8", async () => {
  const d = await nachgebauterDrucker();
  try {
    assert.deepEqual((await zustand(d.ziel)).probleme, []);
    await drucken(d.ziel, "^XA^CI28^FDKühlbox 0–2 °C^FS^XZ");
    await new Promise((r) => setTimeout(r, 50));
    assert.deepEqual(d.empfangen, ["^XA^CI28^FDKühlbox 0–2 °C^FS^XZ"]);
  } finally {
    d.schliessen();
  }
});

test("Drucker nicht erreichbar: verständliche Meldung", async () => {
  const d = await nachgebauterDrucker();
  d.schliessen();
  await assert.rejects(() => zustand(d.ziel), /nicht erreichbar/);
});

test("Dienst druckt alle offenen Aufträge und meldet sie als gedruckt", async () => {
  const d = await nachgebauterDrucker();
  const db = nachgebauteDb([{ id: "a1", zpl: "^XA1^XZ" }, { id: "a2", zpl: "^XA2^XZ" }]);
  try {
    const dienst = erstelleDienst({ db, drucker: { zustand: () => zustand(d.ziel), drucken: (z) => drucken(d.ziel, z) } });
    assert.equal(await dienst.runde(), 2);
    await new Promise((r) => setTimeout(r, 50));
    assert.deepEqual(d.empfangen, ["^XA1^XZ", "^XA2^XZ"]);
    assert.deepEqual(db.ergebnisse, [{ id: "a1", ok: true, fehler: null }, { id: "a2", ok: true, fehler: null }]);
    assert.deepEqual(db.meldungen, [null]);
  } finally {
    d.schliessen();
  }
});

test("Dienst holt keinen Auftrag, solange der Drucker nicht bereit ist", async () => {
  const d = await nachgebauterDrucker(hs({ papier: "1" }));
  const db = nachgebauteDb([{ id: "a1", zpl: "^XA1^XZ" }]);
  try {
    const dienst = erstelleDienst({ db, drucker: { zustand: () => zustand(d.ziel), drucken: (z) => drucken(d.ziel, z) } });
    assert.equal(await dienst.runde(), 0);
    assert.deepEqual(db.ergebnisse, []);
    assert.deepEqual(db.meldungen, ["Etiketten leer"]);
    assert.deepEqual(d.empfangen, []);
  } finally {
    d.schliessen();
  }
});

test("Sendefehler wird als Fehler gemeldet, danach keine weiteren Aufträge in dieser Runde", async () => {
  const db = nachgebauteDb([{ id: "a1", zpl: "^XA1^XZ" }, { id: "a2", zpl: "^XA2^XZ" }]);
  const dienst = erstelleDienst({
    db,
    drucker: { zustand: async () => ({ gelesen: true, probleme: [] }), drucken: async () => { throw new Error("Verbindung abgebrochen"); } },
  });
  assert.equal(await dienst.runde(), 0);
  assert.deepEqual(db.ergebnisse, [{ id: "a1", ok: false, fehler: "Verbindung abgebrochen" }]);
});

test("Lebenszeichen höchstens jede Minute, ausser die Meldung ändert sich", async () => {
  let t = 0;
  const db = nachgebauteDb([]);
  let probleme = [];
  const dienst = erstelleDienst({ db, jetzt: () => t, drucker: { zustand: async () => ({ gelesen: true, probleme }), drucken: async () => {} } });
  await dienst.runde();
  t = 30_000; await dienst.runde();
  assert.equal(db.meldungen.length, 1);
  probleme = ["Etiketten leer"]; await dienst.runde();
  assert.deepEqual(db.meldungen, [null, "Etiketten leer"]);
  t = 95_000; await dienst.runde();
  assert.equal(db.meldungen.length, 3);
});

test("Probeetikett ist gültiges ZPL ohne Steuerzeichen im Text", () => {
  const z = probeZpl(new Date("2026-12-03T15:00:00Z"));
  assert.match(z, /^\^XA/);
  assert.match(z, /\^XZ$/);
  assert.match(z, /\^BQN,2,4\^FDQA,/);
});

test("Wächter: meldet nichts, solange Runden fertig werden", async () => {
  const { erstelleWaechter } = await import("../src/waechter.js");
  let t = 0;
  const w = erstelleWaechter({ jetzt: () => t });
  for (let i = 0; i < 20; i++) { t += 15_000; w.runde(); assert.equal(w.pruefen(), null); }
});

test("Wächter: Neustart, wenn 3 Minuten keine Runde fertig wird", async () => {
  const { erstelleWaechter } = await import("../src/waechter.js");
  let t = 0;
  const w = erstelleWaechter({ jetzt: () => t });
  for (let i = 0; i < 12; i++) { t += 15_000; assert.equal(w.pruefen(), null); }
  t += 15_000;
  assert.match(w.pruefen(), /hängt/);
});

test("Wächter: Neustart nach dem Ruhezustand", async () => {
  const { erstelleWaechter } = await import("../src/waechter.js");
  let t = 0;
  const w = erstelleWaechter({ jetzt: () => t });
  t += 15_000; w.runde(); assert.equal(w.pruefen(), null);
  t += 2 * 3600_000; // Deckel zu, zwei Stunden später
  assert.equal(w.pruefen(), "Rechner war im Ruhezustand");
});
