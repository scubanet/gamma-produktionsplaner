# Druckdienst

Kleines Programm auf dem Küchen-PC (Entscheid Dominik, 03.12.2026). Es holt die Druckaufträge aus der Datenbank und schickt sie als ZPL an den Etikettendrucker Zebra ZD421 (LAN, feste IP `172.20.140.93`, Port 9100).

```
App (Küchenpass, Packliste, Scan-App)  →  Tabelle druckauftrag  →  Druckdienst auf dem Küchen-PC  →  Zebra ZD421
          Cloud                               Supabase                ausgehend, alle 3 s                Küchennetz
```

- Die App rechnet nichts: Der ZPL-Text entsteht in der Datenbank (`zpl_beutel`, `zpl_kiste`, Migration `20261203150000_druck.sql`).
- Der PC verbindet sich nur nach aussen zur Datenbank. Im Küchennetz muss kein Port geöffnet werden.
- Ist der Drucker nicht bereit (Etiketten oder Farbband leer, Kopf offen, Pause) oder nicht erreichbar, holt der Dienst keine Aufträge. Sie bleiben offen und werden gedruckt, sobald der Drucker wieder bereit ist. Der Grund steht im Lebenszeichen (`druck_zustand.meldung`).
- Ein Auftrag, der länger als 2 Minuten «in Arbeit» hängt, wird zum Fehler und nicht von selbst wiederholt (keine doppelten Etiketten). «Nochmals drucken»: `druckauftrag_nochmals(auftrag)`.
- Der Druck-PC muss laufen, damit gedruckt wird. Steht er, bleiben die Aufträge offen.

## Einrichten (einmal, ca. 20 Minuten)

### 1. Drucker prüfen

- Am ZD421 ein Konfigurationsetikett drucken (Feed und X zusammen 2 Sekunden halten). Die IP-Adresse muss `172.20.140.93` sein.
- Etiketten 100 × 50 mm einlegen, Farbband einlegen, Druckmodus Thermotransfer. Den beweglichen Sensor mittig unter die Etiketten schieben, dann kalibrieren: Pause und X zusammen 2 Sekunden halten. Die X-Taste löscht dabei Etiketten, die im Drucker warten.
- Am Küchen-PC: `ping 172.20.140.93` muss antworten. Im Browser des PCs zeigt `http://172.20.140.93` die Seite des Druckers.

### 2. Zugang zur Datenbank (Supabase-Dashboard, Projekt «Gamma»)

1. **SQL-Editor:** ein langes Passwort wählen (nur Buchstaben und Ziffern, mindestens 24 Zeichen) und ausführen:
   ```sql
   alter role druckdienst with login password 'HIER-DAS-PASSWORT';
   ```
   Die Rolle darf nur drei Funktionen ausführen (Auftrag holen, Ergebnis melden, Lebenszeichen) und keine Tabelle lesen.
2. **Connect › Session pooler:** die Verbindungsadresse kopieren. Benutzer ersetzen durch `druckdienst.oqmtocxemtcsvtzmswwx`, Passwort durch das aus Schritt 1.
3. Zertifikat der Datenbank: `prod-ca-2021.crt` liegt im Repo neben `index.js` (öffentliches Stammzertifikat «Supabase Root 2021 CA», gültig bis 26.04.2031, SHA-256 `80:70:25:AD:…:CA:FA`). Gleiche Datei wie unter **Database › Settings › SSL Configuration › Download certificate**. Ohne sie prüft der Dienst die Gegenstelle nicht und schreibt beim Start eine Warnung ins Log.

Passwort und Adresse kommen nur auf den Druck-PC, nie ins Repo.

### 3. Druck-PC

1. Node.js LTS installieren (https://nodejs.org, Version 22 oder neuer).
2. Den Ordner `druckdienst/` nach `C:\GAMMA\druckdienst` kopieren (`prod-ca-2021.crt` ist dabei).
3. `druckdienst.config.beispiel.json` kopieren als `druckdienst.config.json` und ausfüllen:
   ```json
   {
     "datenbank": "postgresql://druckdienst.oqmtocxemtcsvtzmswwx:PASSWORT@aws-0-eu-central-2.pooler.supabase.com:5432/postgres",
     "ca_datei": "prod-ca-2021.crt",
     "drucker": "172.20.140.93",
     "port": 9100,
     "intervall_s": 3
   }
   ```
   Die Pooler-Adresse genau so übernehmen, wie sie das Dashboard zeigt.
4. In `C:\GAMMA\druckdienst` (Eingabeaufforderung):
   ```
   npm ci --omit=dev
   node index.js --zustand        → «Drucker 172.20.140.93: bereit»
   node index.js --probedruck     → druckt ein Probeetikett
   ```
5. Als Administrator in PowerShell: `powershell -ExecutionPolicy Bypass -File .\einrichten.ps1`. Damit startet der Dienst mit Windows, ohne Anmeldung, und startet nach einem Absturz neu.

### Übergangsweise auf einem Mac

Solange der Küchen-PC nicht bereit ist, läuft der Dienst auch auf einem Mac im Küchennetz (Stand 04.12.2026: Dominiks MacBook). Ordner nach `~/Developer/Gamma/druckdienst`, Node.js installieren, dann:

```
cd ~/Developer/Gamma/druckdienst
bash einrichten-mac.sh
```

Danach braucht es kein Terminal mehr. Der Dienst startet bei der Anmeldung, nach einem Absturz, nach dem Ruhezustand und wenn er hängt (keine Runde seit 3 Minuten) von selbst neu. Gedruckt wird nur, solange der Mac wach und im Küchennetz ist; sonst bleiben die Aufträge offen und kommen, sobald er zurück ist. Nie Mac und PC gleichzeitig laufen lassen (das Lebenszeichen springt hin und her). Mac abmelden: `launchctl bootout gui/$(id -u)/ch.gamma.druckdienst`.

**App «Druckdienst»** (im Ordner, kann ins Dock gezogen werden): Doppelklick prüft, ob der Dienst läuft (Datei `druckdienst.lebt`, wird alle 20 s erneuert). Läuft er nicht oder hängt er, richtet sie ihn ein bzw. startet ihn neu. Zum Schluss sagt sie in einem Fenster, ob der Drucker bereit ist. Läuft der Dienst schon, startet sie nichts neu (kein Abbruch mitten im Druck).

### 4. Kontrolle

- `druckdienst.log` im Ordner zeigt Start, Drucke, Hinweise und Neustarts durch den Wächter («Neustart: …»).
- In der Datenbank: `select * from druck_zustand;` – `erreichbar` ist `true`, `meldung` leer.
- Beim ersten Start werden die offenen Aufträge gedruckt (Stand 03.12.2026: zwei Kisten-Etiketten vom 24.11. und 01.12.2026).

## Probedruck prüfen

Wie in der Spezifikation: Lesbarkeit bei 203 dpi, QR-Code aus 30 cm scannbar, kein Text abgeschnitten, Haftung bei 0–2 °C und TK. Die Zeichenzahl pro Feld in `zpl_beutel` und `zpl_kiste` ist geschätzt; was beim Probedruck zu lang ist, wird dort angepasst.

## Entwickeln

```
npm ci
npm test        # gegen einen nachgebauten Drucker (lokaler TCP-Port) und eine nachgebaute Datenbank
```
