# KpiTile

Zeigt eine Leitzahl mit Label und optionaler Erklärung.

- Zahl in `kpi` (IBM Plex Mono, tabellarische Ziffern), Label und Detail in `label` / `ink-muted`.
- Reihen von 3–4 Kacheln in einem Grid mit `gap` `space-4`; alle Kacheln einer Reihe gleich aufgebaut.
- Die finanzielle Kennzahl (Preis pro Gast) darf `tone="panel"` tragen, sonst nur eine Kachel pro Reihe.
- `status` (`ok`, `info`, `warn`, `critical`) nur, wenn die Zahl Handlung verlangt («Abgelaufen: 2»), sonst weglassen: bei 0 keine Farbe. Ohne `status` trägt die Kachel oben die Bereichsfarbe.
- Unbekannte Werte als Platzhalter `[Preis]`, nie geschätzt.

- Besteht `value` nur aus einem Platzhalter wie `[Preis]` oder `[Ergebnis]`, zeigt die Kachel «fehlt noch» in Grundschrift und den Platzhalter klein und gestrichelt daneben (seit 0.35). Fachlich bleibt es der Platzhalter, nie eine Schätzung.
