#!/bin/bash
# Richtet den GAMMA Druckdienst auf einem Mac ein: startet bei der Anmeldung und nach einem Absturz neu (launchd).
#   cd ~/Developer/Gamma/druckdienst && bash einrichten-mac.sh
# Entfernen:  launchctl bootout gui/$(id -u)/ch.gamma.druckdienst; rm ~/Library/LaunchAgents/ch.gamma.druckdienst.plist
set -euo pipefail

NAME="ch.gamma.druckdienst"
ORDNER="$(cd "$(dirname "$0")" && pwd)"
PLIST="$HOME/Library/LaunchAgents/$NAME.plist"
NODE="$(command -v node || true)"

[ -n "$NODE" ] || { echo "Node.js fehlt. Zuerst Node.js LTS von https://nodejs.org installieren."; exit 1; }
[ -f "$ORDNER/druckdienst.config.json" ] || { echo "druckdienst.config.json fehlt (Vorlage: druckdienst.config.beispiel.json)."; exit 1; }
[ -d "$ORDNER/node_modules" ] || (cd "$ORDNER" && npm ci --omit=dev)

mkdir -p "$HOME/Library/LaunchAgents"
cat > "$PLIST" <<EOF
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
EOF

launchctl bootout "gui/$(id -u)/$NAME" 2>/dev/null || true
launchctl bootstrap "gui/$(id -u)" "$PLIST"
echo "Druckdienst eingerichtet und gestartet. Log: $ORDNER/druckdienst.log"
