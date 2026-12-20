#!/bin/bash
# Beendet den GAMMA Druckdienst auf diesem Mac und nimmt ihn aus dem Autostart (z. B. weil er jetzt auf dem Küchen-PC läuft).
# Doppelklick im Finder. Wieder einschalten: App «Druckdienst» doppelklicken.
NAME="ch.gamma.druckdienst"
launchctl bootout "gui/$(id -u)/$NAME" 2>/dev/null || true
rm -f "$HOME/Library/LaunchAgents/$NAME.plist" "$(cd "$(dirname "$0")" && pwd)/druckdienst.lebt"
/usr/bin/osascript -e 'display dialog "Der Druckdienst ist auf diesem Mac beendet und startet nicht mehr von selbst." with title "Druckdienst" buttons {"OK"} default button 1 with icon note' >/dev/null 2>&1
echo "Druckdienst auf diesem Mac beendet."
