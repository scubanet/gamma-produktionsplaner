# Produktionsplaner

Das Design System der Planungs-App für GAMMA Catering: ruhig, präzise und in der Küche bedienbar. Es wächst mit der App – jeder neue Screen bringt seine Bausteine hierher zurück.

## Wofür die App da ist

Ein Anlass (Gäste, Menü, Serviceart, Location) wird einmal erfasst. Daraus rechnet die App Einkauf, Produktionsplan, Geräte, Material, Personal und Preis ab. Das Design hat drei Aufgaben:

1. **Zusammenfassung vor Detail.** Jeder Screen beginnt mit dem, was entschieden werden muss (KPI-Reihe, dunkles Panel), danach folgen Tabellen.
2. **Jede Zahl ist herleitbar.** Berechnete Werte haben eine Spalte oder Zeile «Herleitung» (z.B. «3 × 120 + 10 % Reserve»).
3. **Bedienbar mit Kochjacke.** Alle Bedienelemente sind mindestens 44 px hoch (`control-height`), Kontraste erfüllen WCAG AA.

## Sprache und Ton

- Schweizer Hochdeutsch, ohne ß: «Grösse», «Gemüsehandel», «Kalbsbraten».
- Küchenvokabular statt Software-Jargon: Stückliste, Arbeitsplan, Charge, Rüstzeit, Regenerieren, Anrichten, Pass, GN 1/1.
- Buttons nennen die Handlung: «Ressourcen berechnen», «Offerte erstellen», «Anfragen & Mieten auslösen».
- Zahlen mit Einheit: `2.40 kg`, `180 min / 60 P`, `CHF 1 250.–`; Zeiten `19:30`, Daten `14.11.2026`.
- Unbekannte Werte als Platzhalter in eckigen Klammern: `[Preis]`, `[Kundenname]` – nie schätzen.
- Fehlendes Personal oder Gerät ist kein Fehler: Es gibt den Freelancer-Pool und Miete. Die App formuliert Zusatzbedarf («+1 Freelancer», «+1 Miete»), nie «Engpass».

## Farbe

Weisser Grund, Fast-Schwarz und Bordeaux kommen von der Website gammacatering.com; Bordeaux bleibt die einzige Aktionsfarbe. Seit 0.55 trägt Farbe Bedeutung, in drei Familien, die sich nicht überschneiden: **Bereich** (wo bin ich), **Status** (was braucht mich), **Lagerart** (wo liegt es). Dazu drei Ortsfarben im Zeitplan.

| Rolle | Token | Einsatz |
| --- | --- | --- |
| Grund | `ground`, `surface` | Seite und Karten |
| Akzent | `accent` (Bordeaux) | Primär-Button, aktiver Nav-Eintrag, Gang-Bezeichnungen, Marker im Zeitplan |
| Ort | `loc-zentral` (Blau), `loc-vorort` (Orange), `loc-logistik` (Grau) | Zeitplan-Balken, Schrittnummern, Legende |
| Bereich | `bereich-heute` (Bordeaux), `bereich-anlaesse` (Petrol), `bereich-planung` (Violett), `bereich-rezepte` (Beere), `bereich-verwaltung` (Schiefer), je `-tint` | Navigation, Reiter, Linie unter Abschnittstiteln, Strich der Kennzahlen; gesetzt mit `pl-bereich--*` auf `pl-app`, in CSS als `--bereich` |
| Status | `status-ok` (Grün), `status-info` (Blau), `status-warn` (Gelb), `status-critical` (Rot), je `-bg`, `-ink`, `-mark` | StatusPill, Notice, KpiTile, Zeilen. `-mark` für Punkt, Strich, Balken und Zahlen ab 18 px |
| Lagerart | `lager-tk` (Dunkelblau), `lager-kuehl` (Türkis), `lager-trocken` (Sand) | nur Chip |
| Panel | `panel`, `panel-ink` | Die eine dunkle Zusammenfassung pro Screen |

Regeln:

- Pro Ansicht genau eine Farbcodierung. Im Leitstand bedeuten Blau/Orange/Bordeaux die Anlässe A/B/C – dort keine Ortsfarben gleichzeitig.
- Farbe steht nie allein: daneben steht immer das Wort oder die Zahl.
- Bereichsfarben sind nie Status: keine davon ist Grün, Gelb, Rot oder Hellblau.
- Erledigt ist grün (Häkchen, Fortschritt), offen oder überfällig gelb, echter Fehler rot, zur Kenntnis blau. Was niemand tun muss, bleibt ohne Farbe.
- Zusatzbedarf ist `status-info`, nicht `status-critical`. Rot ist für echte Fehler reserviert (Allergen-Konflikt, stornierte Lieferung).
- Blau und Orange unterscheiden sich auch in der Helligkeit, damit sie bei Farbsehschwäche lesbar bleiben.

## Typografie

Inter Tight für alles Lesbare, IBM Plex Mono für Zahlen (tabellarische Ziffern, damit Mengen untereinander stehen). Beide selbst ausgeliefert aus `assets/fonts/` (SIL Open Font License, Lizenztexte daneben), nicht von Google geladen. Inter Tight ist Platzhalter für die Hausschrift PP Neue Montreal der Website; sie ist lizenzpflichtig und ersetzt Inter Tight in `font-sans`, sobald GAMMA die Webfont-Lizenz bestätigt.

- Seitentitel `page-title` 44/500 in Grossbuchstaben; ist der Titel ein Name aus den Daten (Rezept, Gericht, Anlass, Karte, Offerte), steht er mit `pl-h1--name` in Normalschrift 36/500, Abschnittstitel `group-title` 18/600, Kartentitel `section-title` 16/600, Text `body` 14/400.
- Labels `label` 12/500 in `ink-muted`; Tabellenköpfe und Breadcrumb `table-head` 11/500 in Grossbuchstaben mit 0.08em Laufweite, Tabellenkopf mit Linie in `ink`; Gang-Bezeichnungen `eyebrow` 12/600 in Grossbuchstaben mit 0.06em Laufweite.
- Kennzahlen `kpi` 30 und `kpi-lg` 40 in Mono; Tabellenzahlen `figure` 13 in Mono, rechtsbündig.

## Layout

- Hauptnavigation oben (TopNav) mit fünf Bereichen, darunter die Seiten des Bereichs als Tabs; Inhalt mit `space-8` oben und `space-10` seitlich. Die SideNav (links, `sidenav-width` 232 px) bleibt für die Mockups.
- Kopfzeile: Breadcrumb (`caption`), Seitentitel, rechts die Aktionen (Sekundär vor Primär).
- Die Anmeldeseite steht ohne Navigation in `pl-auth`: Marke, eine Karte mit `shadow-card`, Fusszeile, alles mittig.
- Schatten nur für Flächen über dem Inhalt (`shadow-overlay`: Dialog, Benutzer-Menü) und die Karte der Anmeldeseite (`shadow-card`).
- Links im Text und in Tabellen stehen in `accent` (`pl-link`), nie im Blau des Browsers. Führt eine Tabellenzeile zu einer Seite, ist die ganze Zeile klickbar.
- Inhalt in Karten (`radius-lg`, Rahmen `border`, keine Schatten), Abstände `space-6`, KPI-Reihen `space-4`.
- Filter über einer Liste stehen in `pl-filter`: zuoberst die Tagesauswahl, darunter `pl-filter__zeile` mit Feldern (200 px, Suche 320 px) und weiteren Auswahlen nebeneinander. Felder nie über die ganze Breite ziehen. Am Handy je zwei Felder pro Zeile, die Tage zum Wischen.
- Abschnitte ohne Karte beginnen mit `pl-section-title` (`group-title` 18/600, Linie in der Bereichsfarbe, mit `--warn` oder `--critical` in der Statusfarbe, Zähler in `pl-section-title__zahl`), mehrere untereinander in `pl-abschnitte`; darunter Zeilen `pl-todo` oder `pl-list-row`. So ist der Leitstand gebaut.
- Zum Abhaken am Posten (Küchenpass) dienen Zeilen `pl-pass`, Häkchen 32 px; die Nebenzeile `pl-pass__lager` in Grundschrift, die Menge vorne in `b`, ein Status als StatusPill. Abgehakt wird nur über das Kästchen (Entscheid Dominik 06.12.2026, gegen versehentliches Abhaken am iPad): `pl-pass__haken` ist ein `div`, das Häkchen steht allein in `label.pl-pass__kaestchen` (Trefferfläche 56 px) und braucht ein `aria-label`; dasselbe im Kopf `pl-pass-gruppe__kopf`. `pl-pass--aktiv` hebt die zuletzt gescannte oder abgehakte Zeile hervor (Packliste der Scan-App); ein deaktiviertes Häkchen zeigt einen Stand, den der Scan setzt. Dasselbe Produkt für mehrere Anlässe steht in einer Gruppe `pl-pass-gruppe`: Kopf `pl-pass-gruppe__kopf` mit Name, Anzahl und Total (`pl-pass-gruppe__total`, Wert aus der Datenbank), optional mit Sammel-Häkchen; darunter eingerückt je Anlass eine `pl-pass`-Zeile mit dem Anlass als Name und der Menge rechts (`pl-pass__menge`). Hat eine Zeile mehrere Aktionen, stehen sie in `pl-pass__aktionen`: ab 1200 px nebeneinander, schmaler hinter dem Knopf «Mehr» (`pl-pass__mehr`) auf einer eigenen Zeile. Eine als dringend markierte Zeile trägt `pl-pass--dringend` (Grund `accent-tint`, Strich links in `accent`), eine überfällige `pl-pass--warn` (Strich links in `status-warn-mark`) und die StatusPill `dringend`.
- Stand pro Anlass (Produktionsplan): je Anlass ein aufklappbares `details.pl-details.pl-stand`; im `summary` steht `pl-stand__kopf` mit Name und Datum (`pl-stand__titel`), dem Balken `pl-anteil pl-stand__balken` (produziert `pl-pill--ok`, teilweise `pl-pill--info`, offen `pl-pill--neutral`) und den Zahlen (`pl-stand__zahlen`, darunter `pl-stand__nicht` für Zukauf, Lager, vor Ort). Aufgeklappt Gruppen mit `pl-section-title` und `pl-list-row`. Unter 720 px untereinander.
- Schon eingeplant (Vorausplanung): `pl-geplant pl-geplant--ganz` (grün, `status-ok`) oder `pl-geplant--teil` (gelb, `status-warn`) auf `details.pl-stand` und `pl-list-row` färbt die ganze Zeile. Immer zusammen mit einer StatusPill («Eingeplant», «Teilweise eingeplant: 4 kg, offen 6 kg»), nie nur Farbe.
- Mep-Liste (Anlass): das MEP-Sheet aus Bp Event. Kopf als `dl.pl-mep-kopf` (je `div` mit `dt`/`dd`), Hinweise `pl-mep-hinweis` (Wichtig) und `pl-mep-hinweis--notiz` (Notiz zum Anlass) mit `pl-mep-wer` (Kürzel, Zeit). Je Rubrik `h2.pl-mep-rubrik`, je Gericht `pl-mep-gericht`: links `pl-mep-gericht__seite` (Geschirr, Foto `pl-mep-gericht__foto`), rechts `pl-mep-gericht__name`, Tabelle `pl-mep-tabelle` (Häkchen vorne in `td.pl-mep-haken-spalte` mit `label.pl-mep-haken`, 44 px; Zahlen `pl-mep-zahl` mit Herleitung als `pl-sub`; mit `pl-mep-tabelle--ort` steht unter dem Stand der Lagerort als `pl-mep-ort`, im Druck auf derselben Zeile), Schreiblinien `pl-mep-linien` (Sauce, Garnitur) und `pl-mep-notiz`. Unter 720 px untereinander (nur `screen`, sonst gilt es auch für A4); im Druck kompakt: 9 pt, Kopf dreispaltig, ohne Fotos, Spaltentitel und Herleitung, eine Zeile pro Komponente, Geschirr-Spalte 28 mm.
- Druck («Drucken / PDF»): Bedienelemente tragen `pl-print-hide`, was nur auf Papier gehört (gewählte Menge, Druckdatum), `pl-print-only`. Mehrere Blätter in einem Druck: ab dem zweiten `pl-print-umbruch` (neue Seite).
- Alles bricht um: Navigation stapelt sich über dem Inhalt, Kartenreihen werden einspaltig, Tabellen und Zeitpläne scrollen in ihrem Container.

## Bewegung

Bewegung zeigt einen Zustand, sie schmückt nicht. Zwei Dauern: `motion-fast` (120 ms) für Hover, Fokus und Auswahl, `motion-base` (200 ms) für das Einblenden von Dialog und Detailspalte und das Wachsen von Fortschrittsbalken; Verlauf `ease-standard`. Keine festen Millisekunden in Screens. Bei `prefers-reduced-motion: reduce` sind beide Dauern 0.

## Ikonografie

Linien-Icons, 18 px, Strichstärke 1.8, `currentColor`, abgerundete Enden. Keine Emoji. Sie liegen als Komponente Icon im System (Suchen, Drucken, Hinzufügen, Bearbeiten, Schliessen, Sortierrichtung). Icons stehen nur neben Text (Navigation, Buttons); reine Icon-Buttons brauchen ein `aria-label`.

## Logo

Die Marke steht als Komponente Brand in der Kopfzeile und auf der Anmeldeseite. Die Bildmarke ist eine einzige Datei, `assets/bildmarke.svg`; daraus erzeugt `app/scripts/icons.mjs` Favicon und App-Icons. Noch liegt dort ein Platzhalter (bordeauxrotes Quadrat in `accent`), bis GAMMA die Bildmarke («G» im Kreisring) als Vektordatei liefert. Kopfzeile und Anmeldung zeigen bis dahin das Rasterbild der Website (`assets/bildmarke-web.png`, 74 px); Favicon und App-Icons bleiben beim Platzhalter. Das Logo wird nicht verändert: nur Schwarz oder Weiss oder nach Vorgabe von GAMMA, Schutzraum einhalten.

## Komponenten

Button, Card, KpiTile, StatusPill, LocationTag, SegmentedControl, TextField, Checkbox, DataTable, Timeline, SideNav, Notice, Select, Dialog, Fieldset, ItemList, Chip, RecipeGroups, TopNav, Tabs, DetailPanel, Brand, Icon, UserMenu, Skeleton, EmptyState, Meldezeile, Etikett, ScanFlaeche, QrBild, Druckkopf, Schnellsuche. Alle unter dem Namensraum `Planer`, gestylt über `bundle.css` und die Tokens.

## Wie das System weiterwächst

1. Neuer Screen in der App → zuerst prüfen, ob bestehende Komponenten reichen.
2. Neues Muster, das zweimal vorkommt → als Komponente hier aufnehmen (README, Preview, Typen).
3. Neue Farbe oder Grösse nur als Token mit Usage-Notiz, nie als Hex im Screen.
4. Jede Änderung im Änderungsprotokoll festhalten.
