#!/bin/bash
# Richtet den GAMMA Druckdienst auf einem Mac ein und startet ihn (neu): startet bei der Anmeldung, nach einem Absturz,
# nach dem Ruhezustand und wenn er hängt von selbst neu (launchd + Wächter im Dienst).
#   Am einfachsten: Doppelklick auf «Druckdienst.app» in diesem Ordner. Oder im Terminal:
#   cd ~/Developer/Gamma/druckdienst && bash einrichten-mac.sh
# Entfernen:  launchctl bootout gui/$(id -u)/ch.gamma.druckdienst; rm ~/Library/LaunchAgents/ch.gamma.druckdienst.plist
set -euo pipefail

NAME="ch.gamma.druckdienst"
ORDNER="$(cd "$(dirname "$0")" && pwd)"
PLIST="$HOME/Library/LaunchAgents/$NAME.plist"
DOMAIN="gui/$(id -u)"

# Node suchen, auch wenn PATH knapp ist (Start aus dem Finder).
NODE="${NODE:-$(command -v node || true)}"
for k in /opt/homebrew/bin/node /usr/local/bin/node; do
  [ -n "$NODE" ] || { [ -x "$k" ] && NODE="$k"; } || true
done

[ -n "$NODE" ] || { echo "Node.js fehlt. Zuerst Node.js LTS von https://nodejs.org installieren."; exit 1; }
[ -f "$ORDNER/druckdienst.config.json" ] || { echo "druckdienst.config.json fehlt (Vorlage: druckdienst.config.beispiel.json)."; exit 1; }
[ -d "$ORDNER/node_modules" ] || (cd "$ORDNER" && PATH="$(dirname "$NODE"):$PATH" npm ci --omit=dev)

mkdir -p "$HOME/Library/LaunchAgents"
NEU="$(mktemp)"
cat > "$NEU" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$NAME</string>
  <key>ProgramArguments</key><array><string>$NODE</string><string>$ORDNER/index.js</string></array>
  <key>WorkingDirectory</key><string>$ORDNER</string>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>ThrottleInterval</key><integer>30</integer>
  <key>StandardOutPath</key><string>/dev/null</string>
  <key>StandardErrorPath</key><string>$ORDNER/druckdienst.fehler.log</string>
</dict>
</plist>
PLIST

geladen() { launchctl print "$DOMAIN/$NAME" >/dev/null 2>&1; }

if geladen && cmp -s "$NEU" "$PLIST"; then
  # Schon eingerichtet: nur neu starten.
  rm -f "$NEU"
  launchctl kickstart -k "$DOMAIN/$NAME"
else
  if geladen; then
    launchctl bootout "$DOMAIN/$NAME" 2>/dev/null || true
    # Warten, bis der alte Dienst wirklich weg ist (sonst «Bootstrap failed: 5»).
    for _ in $(seq 1 20); do geladen || break; sleep 0.5; done
  fi
  mv "$NEU" "$PLIST"
  for _ in 1 2 3; do
    launchctl bootstrap "$DOMAIN" "$PLIST" 2>/dev/null && break
    sleep 2
  done
fi

geladen || { echo "Druckdienst konnte nicht gestartet werden (launchd)."; exit 1; }
echo "Druckdienst eingerichtet und gestartet. Log: $ORDNER/druckdienst.log"
