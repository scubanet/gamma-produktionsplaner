@echo off
rem GAMMA Druckdienst: Doppelklick richtet den Druckdienst auf diesem PC ein (ohne Adminrechte), startet ihn wenn noetig
rem und sagt, ob der Drucker bereit ist. Beenden und aus dem Autostart nehmen: Druckdienst-entfernen.cmd.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0druckdienst-windows.ps1"
if %errorlevel% equ 1 (
  echo.
  echo Der Druckdienst wurde nicht eingerichtet. Steht oben "Ausfuehrung von Skripts ist deaktiviert"
  echo oder "durch Gruppenrichtlinie blockiert", sperrt der PC Skripte: dann braucht es die IT.
  pause
)
