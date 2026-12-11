// GAMMA Druckdienst: läuft auf dem Küchen-PC, holt Druckaufträge aus der Datenbank und druckt sie auf dem Zebra.
//
//   node index.js                 Dienst starten (läuft dauernd)
//   node index.js --zustand       Nur den Drucker abfragen, ohne Datenbank
//   node index.js --probedruck    Ein Probeetikett drucken, ohne Datenbank
//
// Einstellungen in druckdienst.config.json neben dieser Datei (Vorlage: druckdienst.config.beispiel.json).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { drucken, probeZpl, zustand } from "./src/drucker.js";
import { erstelleDienst, VERSION } from "./src/dienst.js";
import { erstelleWaechter } from "./src/waechter.js";

const ORDNER = path.dirname(fileURLToPath(import.meta.url));
const LOGDATEI = path.join(ORDNER, "druckdienst.log");
// Zeitpunkt der letzten fertigen Runde. Die App «Druckdienst» liest ihn, um zu sehen, ob der Dienst läuft.
const LEBTDATEI = path.join(ORDNER, "druckdienst.lebt");

function log(text) {
  const zeile = `${new Date().toISOString()}  ${text}`;
  console.log(zeile);
  try {
    if (fs.existsSync(LOGDATEI) && fs.statSync(LOGDATEI).size > 1_000_000) fs.renameSync(LOGDATEI, `${LOGDATEI}.1`);
    fs.appendFileSync(LOGDATEI, zeile + os.EOL);
  } catch {
    // Log ist Hilfe, kein Muss.
  }
}

function konfiguration() {
  const datei = path.join(ORDNER, "druckdienst.config.json");
  if (!fs.existsSync(datei)) throw new Error(`Einstellungen fehlen: ${datei} (Vorlage druckdienst.config.beispiel.json kopieren)`);
  const k = JSON.parse(fs.readFileSync(datei, "utf8"));
  if (!k.drucker) throw new Error("Einstellung «drucker» (IP-Adresse) fehlt");
  return { port: 9100, intervall_s: 3, ...k };
}

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const k = konfiguration();
  const ziel = { host: k.drucker, port: k.port };

  if (process.argv.includes("--zustand")) {
    const z = await zustand(ziel);
    console.log(z.probleme.length ? `Drucker ${k.drucker}: ${z.probleme.join(", ")}`
      : z.gelesen ? `Drucker ${k.drucker}: bereit` : `Drucker ${k.drucker}: erreichbar, meldet keinen Zustand (~HS)`);
    return;
  }
  if (process.argv.includes("--probedruck")) {
    await drucken(ziel, probeZpl());
    console.log(`Probeetikett an ${k.drucker}:${k.port} gesendet`);
    return;
  }

  if (!k.datenbank || k.datenbank.includes("[PASSWORT]")) throw new Error("Einstellung «datenbank» fehlt oder enthält noch [PASSWORT]");
  let ssl;
  if (k.ca_datei && fs.existsSync(path.resolve(ORDNER, k.ca_datei))) {
    ssl = { ca: fs.readFileSync(path.resolve(ORDNER, k.ca_datei), "utf8"), rejectUnauthorized: true };
  } else {
    ssl = { rejectUnauthorized: false };
    log("Warnung: ohne Zertifikat der Datenbank (ca_datei). Verbindung verschlüsselt, Gegenstelle nicht geprüft.");
  }
  const url = new URL(k.datenbank);
  url.searchParams.delete("sslmode");
  // query_timeout und keepAlive: nach Ruhezustand oder Netzwechsel bricht eine Abfrage ab, statt ewig zu warten.
  const pool = new pg.Pool({
    connectionString: url.toString(), ssl, max: 1, idleTimeoutMillis: 60_000, connectionTimeoutMillis: 15_000,
    query_timeout: 30_000, keepAlive: true, keepAliveInitialDelayMillis: 10_000,
  });
  pool.on("error", (e) => log(`Datenbank: Verbindung verloren (${e.message})`));

  const db = {
    async lebenszeichen({ rechner, drucker, version, meldung }) {
      await pool.query("select druckdienst.lebenszeichen($1, $2, $3, $4)", [rechner, drucker, version, meldung]);
    },
    async auftragHolen() {
      const r = await pool.query("select id, zpl from druckdienst.auftrag_holen()");
      return r.rows[0] ?? null;
    },
    async ergebnisMelden(id, gedruckt, fehler) {
      await pool.query("select druckdienst.ergebnis_melden($1, $2, $3)", [id, gedruckt, fehler]);
    },
  };
  const dienst = erstelleDienst({
    db,
    drucker: { zustand: () => zustand(ziel), drucken: (zpl) => drucken(ziel, zpl) },
    log,
    rechner: os.hostname(),
    druckerName: `${k.drucker}:${k.port}`,
  });

  log(`Druckdienst ${VERSION} gestartet, Drucker ${k.drucker}:${k.port}, alle ${k.intervall_s} s`);

  const waechter = erstelleWaechter();
  setInterval(() => {
    const grund = waechter.pruefen();
    if (!grund) return;
    log(`Neustart: ${grund}`);
    process.exit(1); // Der Autostart startet den Dienst neu.
  }, waechter.pruefMs);

  let lebtGeschrieben = 0;
  let fehlerZuvor = null;
  for (;;) {
    try {
      await dienst.runde();
      if (fehlerZuvor) log("Datenbank wieder erreichbar");
      fehlerZuvor = null;
    } catch (e) {
      // Datenbank nicht erreichbar: weiterlaufen, Aufträge bleiben offen.
      if (e.message !== fehlerZuvor) log(`Datenbank: ${e.message}`);
      fehlerZuvor = e.message;
    }
    waechter.runde();
    if (Date.now() - lebtGeschrieben > 20_000) {
      try {
        fs.writeFileSync(LEBTDATEI, new Date().toISOString());
        lebtGeschrieben = Date.now();
      } catch {
        // nur Hilfe für die App
      }
    }
    await pause(k.intervall_s * 1000);
  }
}

main().catch((e) => {
  log(`Abbruch: ${e.message}`);
  process.exit(1);
});
