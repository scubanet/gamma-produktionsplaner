# Richtet den GAMMA Druckdienst als Aufgabe ein, die beim Start von Windows läuft (ohne Anmeldung).
# Als Administrator ausführen:  Rechtsklick auf PowerShell › «Als Administrator ausführen», dann
#   cd C:\GAMMA\druckdienst
#   powershell -ExecutionPolicy Bypass -File .\einrichten.ps1
# Entfernen:  Unregister-ScheduledTask -TaskName "GAMMA Druckdienst" -Confirm:$false

$ErrorActionPreference = "Stop"
$name = "GAMMA Druckdienst"
$ordner = $PSScriptRoot

$node = (Get-Command node -ErrorAction SilentlyContinue).Source
if (-not $node) { throw "Node.js fehlt. Zuerst Node.js LTS von https://nodejs.org installieren." }
if (-not (Test-Path (Join-Path $ordner "druckdienst.config.json"))) { throw "druckdienst.config.json fehlt (Vorlage: druckdienst.config.beispiel.json)." }
if (-not (Test-Path (Join-Path $ordner "node_modules"))) {
  Push-Location $ordner; npm ci --omit=dev; Pop-Location
}

$aktion = New-ScheduledTaskAction -Execute $node -Argument "`"$ordner\index.js`"" -WorkingDirectory $ordner
$ausloeser = New-ScheduledTaskTrigger -AtStartup
$einstellungen = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
  -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew
$benutzer = New-ScheduledTaskPrincipal -UserId "SYSTEM" -LogonType ServiceAccount -RunLevel Highest

Register-ScheduledTask -TaskName $name -Action $aktion -Trigger $ausloeser -Settings $einstellungen -Principal $benutzer -Force | Out-Null
Start-ScheduledTask -TaskName $name
Write-Host "«$name» eingerichtet und gestartet. Log: $ordner\druckdienst.log"
