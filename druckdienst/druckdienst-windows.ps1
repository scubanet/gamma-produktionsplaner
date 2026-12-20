# GAMMA Druckdienst auf einem Windows-PC, ohne Adminrechte.
#
# Normal: Doppelklick auf «Druckdienst.cmd» im selben Ordner. Das ruft dieses Skript ohne Schalter auf:
#   - holt Node.js als ZIP in den Unterordner «node», falls auf dem PC keines installiert ist (kein Setup, kein Admin),
#   - installiert die Programmteile (npm ci),
#   - legt eine Verknüpfung in den Autostart-Ordner des Benutzers (startet bei jeder Anmeldung, ohne Admin),
#   - startet den Dienst unsichtbar, falls er nicht schon läuft, und sagt in einem Fenster, ob der Drucker bereit ist.
#
#   -Lauf       Wird vom Autostart benutzt: lässt den Dienst dauernd laufen und startet ihn nach einem Absturz, nach dem
#               Ruhezustand oder wenn er hängt (Wächter im Dienst) nach 30 s neu. Läuft höchstens einmal pro Benutzer.
#   -Entfernen  Beendet den Dienst und nimmt ihn aus dem Autostart. Ordner und Einstellungen bleiben.
#   -Still      Keine Fenster, nur Text (für Tests).
# Exit-Code 2: Fehler mit Meldung. Code 1 kommt nur von Windows selbst (z. B. Skripte per Gruppenrichtlinie gesperrt).
param([switch]$Lauf, [switch]$Entfernen, [switch]$Still)

$ErrorActionPreference = "Stop"
$ordner = $PSScriptRoot
$name = "GAMMA Druckdienst"
$lebt = Join-Path $ordner "druckdienst.lebt"
$logdatei = Join-Path $ordner "druckdienst.log"
$verknuepfung = Join-Path ([Environment]::GetFolderPath("Startup")) "$name.lnk"
$powershell = Join-Path $env:SystemRoot "System32\WindowsPowerShell\v1.0\powershell.exe"
$selbst = Join-Path $ordner "druckdienst-windows.ps1"

function Log([string]$text) {
  $zeile = "{0}  {1}" -f (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ss.fffZ"), $text
  try { Add-Content -Path $logdatei -Value $zeile -Encoding UTF8 } catch { }
}

function Meldung([string]$text, [string]$art = "info") {
  # art: info | warnung | fehler | frage (gibt $true bei «Ja» zurück)
  if ($Still) { Write-Host $text; return $true }
  Add-Type -AssemblyName System.Windows.Forms
  $symbol = @{ info = "Information"; warnung = "Warning"; fehler = "Error"; frage = "Question" }[$art]
  $knoepfe = if ($art -eq "frage") { "YesNo" } else { "OK" }
  $antwort = [System.Windows.Forms.MessageBox]::Show($text, "Druckdienst", $knoepfe, $symbol)
  return ($antwort -eq "Yes" -or $antwort -eq "OK")
}

function Frisch([int]$sekunden) {
  if (-not (Test-Path $lebt)) { return $false }
  return ((Get-Date) - (Get-Item $lebt).LastWriteTime).TotalSeconds -lt $sekunden
}

# Node.js: zuerst die Kopie im Ordner «node», sonst ein installiertes.
function NodeSuchen {
  $eigen = Join-Path $ordner "node\node.exe"
  if (Test-Path $eigen) { return $eigen }
  $installiert = Get-Command node.exe -ErrorAction SilentlyContinue
  if ($installiert) { return $installiert.Source }
  return $null
}

# Holt die aktuelle LTS-Version von nodejs.org als ZIP, prüft die Prüfsumme und entpackt sie nach «node».
function NodeHolen {
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  $ProgressPreference = "SilentlyContinue"
  $art = if ($env:PROCESSOR_ARCHITECTURE -eq "ARM64") { "win-arm64" } else { "win-x64" }
  $liste = Invoke-RestMethod -UseBasicParsing "https://nodejs.org/dist/index.json"
  $v = ($liste | Where-Object { $_.lts -and ($_.files -contains "$art-zip") } | Select-Object -First 1).version
  if (-not $v) { throw "Keine passende Node.js-Version auf nodejs.org gefunden." }
  $datei = "node-$v-$art.zip"
  $tmp = Join-Path $env:TEMP "gamma-node-$([guid]::NewGuid().ToString('N'))"
  New-Item -ItemType Directory -Path $tmp | Out-Null
  try {
    $zip = Join-Path $tmp $datei
    Invoke-WebRequest -UseBasicParsing "https://nodejs.org/dist/$v/$datei" -OutFile $zip
    $summen = (Invoke-WebRequest -UseBasicParsing "https://nodejs.org/dist/$v/SHASUMS256.txt").Content
    $soll = ($summen -split "`n" | Where-Object { $_ -match "\s$([regex]::Escape($datei))\s*$" }) -replace "\s.*$", ""
    $ist = (Get-FileHash -Algorithm SHA256 $zip).Hash
    if (-not $soll -or $ist -ne $soll.Trim().ToUpper()) { throw "Node.js-Download beschädigt (Prüfsumme stimmt nicht)." }
    Expand-Archive -Path $zip -DestinationPath $tmp
    $ziel = Join-Path $ordner "node"
    if (Test-Path $ziel) { Remove-Item -Recurse -Force $ziel }
    Move-Item -Path (Join-Path $tmp ($datei -replace "\.zip$", "")) -Destination $ziel
  } finally {
    Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
  }
  return (Join-Path $ordner "node\node.exe")
}

# Prozesse dieses Ordners: der Dienst (node index.js) und die Schleife (-Lauf).
function Prozesse([string]$programm, [string]$merkmal) {
  Get-CimInstance Win32_Process -Filter "Name='$programm'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -and $_.CommandLine.Contains($merkmal) }
}
function DienstProzesse { Prozesse "node.exe" (Join-Path $ordner "index.js") }
function SchleifenProzesse { Prozesse "powershell.exe" "$selbst`" -Lauf" | Where-Object { $_.ProcessId -ne $PID } }

function SchleifeStarten {
  Start-Process -FilePath $powershell -WindowStyle Hidden -ArgumentList `
    "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$selbst`" -Lauf"
}

# ---------------------------------------------------------------- Schleife (Autostart)
if ($Lauf) {
  $mutex = New-Object System.Threading.Mutex($false, "Local\GAMMA-Druckdienst")
  if (-not $mutex.WaitOne(0)) { exit 0 } # läuft schon
  $node = NodeSuchen
  if (-not $node) { Log "Abbruch: Node.js fehlt. Druckdienst.cmd doppelklicken."; exit 1 }
  while ($true) {
    $p = Start-Process -FilePath $node -ArgumentList "`"$(Join-Path $ordner 'index.js')`"" -WorkingDirectory $ordner `
      -NoNewWindow -PassThru -RedirectStandardOutput (Join-Path $ordner "druckdienst.ausgabe.log") `
      -RedirectStandardError (Join-Path $ordner "druckdienst.fehler.log")
    $p.WaitForExit()
    Log "Dienst beendet (Code $($p.ExitCode)), Neustart in 30 s"
    Start-Sleep -Seconds 30
  }
}

# ---------------------------------------------------------------- Entfernen
if ($Entfernen) {
  SchleifenProzesse | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  DienstProzesse | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  Remove-Item -Force $verknuepfung -ErrorAction SilentlyContinue
  Remove-Item -Force $lebt -ErrorAction SilentlyContinue
  Log "Druckdienst auf diesem PC beendet und aus dem Autostart genommen"
  Meldung "Der Druckdienst ist auf diesem PC beendet und startet nicht mehr von selbst.`n`nWieder einschalten: Druckdienst.cmd doppelklicken." | Out-Null
  exit 0
}

# ---------------------------------------------------------------- Einrichten, prüfen, starten (Doppelklick)
try {
  if (-not (Test-Path (Join-Path $ordner "index.js"))) { throw "Ordner des Druckdienstes unvollständig (index.js fehlt)." }
  if (-not (Test-Path (Join-Path $ordner "druckdienst.config.json"))) {
    throw "Die Datei druckdienst.config.json fehlt.`n`nAm einfachsten die Datei vom MacBook kopieren (Ordner Developer › Gamma › druckdienst) und neben Druckdienst.cmd legen."
  }
  # Dateien aus dem Internet oder von einer Freigabe: Windows-Sperre aufheben (für den eigenen Benutzer erlaubt).
  Get-ChildItem -Path $ordner -Recurse -File -ErrorAction SilentlyContinue | Unblock-File -ErrorAction SilentlyContinue

  $neu = -not (Test-Path $verknuepfung)
  if ($neu) {
    $ok = Meldung ("Der Druckdienst wird auf diesem PC eingerichtet und startet danach bei jeder Anmeldung.`n`n" +
      "Er darf nicht gleichzeitig auch auf dem MacBook laufen. Ist er auf dem MacBook beendet (Druckdienst beenden.command)?") "frage"
    if (-not $ok) { exit 0 }
  }

  $node = NodeSuchen
  if (-not $node) {
    if (-not $Still) { Write-Host "Node.js wird geholt (ca. 30 MB), bitte warten ..." }
    $node = NodeHolen
  }
  if (-not (Test-Path (Join-Path $ordner "node_modules\pg"))) {
    if (-not $Still) { Write-Host "Programmteile werden installiert ..." }
    $npm = Join-Path (Split-Path $node) "node_modules\npm\bin\npm-cli.js"
    if (-not (Test-Path $npm)) { throw "npm nicht gefunden neben $node." }
    Push-Location $ordner
    try { & $node $npm ci --omit=dev --no-audit --no-fund | Out-Host } finally { Pop-Location }
    if ($LASTEXITCODE -ne 0) { throw "npm ci ist fehlgeschlagen (Code $LASTEXITCODE)." }
  }

  # Autostart: Verknüpfung im Autostart-Ordner des Benutzers.
  $shell = New-Object -ComObject WScript.Shell
  $lnk = $shell.CreateShortcut($verknuepfung)
  $lnk.TargetPath = $powershell
  $lnk.Arguments = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$selbst`" -Lauf"
  $lnk.WorkingDirectory = $ordner
  $lnk.WindowStyle = 7
  $lnk.Description = "GAMMA Druckdienst (Etiketten)"
  $lnk.Save()
  if ($neu) { Log "Druckdienst auf diesem PC eingerichtet (Autostart bei Anmeldung)" }

  if (Frisch 45) {
    $stand = "Der Druckdienst läuft."
  } else {
    # Läuft nicht oder hängt: Dienst beenden (die Schleife startet ihn neu) bzw. Schleife starten.
    DienstProzesse | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
    if (-not (SchleifenProzesse)) { SchleifeStarten }
    for ($i = 0; $i -lt 60 -and -not (Frisch 15); $i++) { Start-Sleep -Seconds 1 }
    if (-not (Frisch 15)) {
      $letzte = (Get-Content $logdatei -Tail 3 -ErrorAction SilentlyContinue | ForEach-Object { if ($_.Length -gt 26) { $_.Substring(26) } else { $_ } }) -join "`n"
      Meldung "Der Druckdienst wurde gestartet, meldet sich aber noch nicht.`n`nLetzte Einträge im Log:`n$letzte`n`nIn einer Minute nochmals versuchen. Bleibt es so, Claude fragen." "warnung" | Out-Null
      exit 2
    }
    $stand = "Der Druckdienst wurde gestartet und läuft."
  }

  # Warnungen von Node auf stderr sollen hier keinen Abbruch auslösen.
  $ErrorActionPreference = "Continue"
  Push-Location $ordner
  try { $drucker = (& $node index.js --zustand 2>&1 | Select-Object -Last 1 | Out-String).Trim() } finally { Pop-Location }
  $ErrorActionPreference = "Stop"
  if ($drucker -like "*: bereit*") {
    Meldung "$stand`n$drucker. Etiketten werden gedruckt." "info" | Out-Null
  } elseif ($drucker -like "*nicht erreichbar*" -or $drucker -like "*antwortet nicht*") {
    Meldung "$stand`n`nAber: $drucker.`nIst der PC im Küchennetz und der Drucker eingeschaltet? Die Etiketten warten und kommen, sobald der Drucker erreichbar ist." "warnung" | Out-Null
  } else {
    Meldung "$stand`n`nDrucker meldet: $drucker`nDie Etiketten warten und kommen, sobald der Drucker bereit ist." "warnung" | Out-Null
  }
} catch {
  Meldung "Der Druckdienst konnte nicht eingerichtet werden.`n`n$($_.Exception.Message)" "fehler" | Out-Null
  exit 2
}
