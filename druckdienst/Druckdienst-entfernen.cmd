@echo off
rem Beendet den GAMMA Druckdienst auf diesem PC und nimmt ihn aus dem Autostart. Wieder einschalten: Druckdienst.cmd.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0druckdienst-windows.ps1" -Entfernen
