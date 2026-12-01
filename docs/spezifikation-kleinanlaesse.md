# Spezifikation: Kleinanlässe (Produktion pro Anlass)

Stand: 01.12.2026 · Status: umgesetzt am 01.12.2026 (Abweichung in Abschnitt 1, siehe docs/supabase.md) · Auslöser: Anlass «Leidessen Roffi» vom 05.12.2026 (33 Gäste)

## Ziel

Kleine Anlässe bekommen einen eigenen Platz in der Produktion. Sie fliessen nicht in die Wellenplanung der Saison ein. Jeder Kleinanlass wird für sich produziert, kurz vor dem Anlass, und im Küchenpass abgehakt und etikettiert.

## Entscheide

| Datum | Entscheid |
|---|---|
| 01.12.2026 | Kleinanlässe fliessen nicht in die Wellenplanung ein (Dominik). |
| 01.12.2026 | Eigener Platz als «Produktion pro Anlass» im Küchenpass, keine eigene Welle und keine eigene Saison (Dominik: «passt»). |
| 01.12.2026 | Einkauf, Packliste, Scannen und Aufwand pro Anlass sind vorerst nicht im Umfang. |

## Ausgangslage

- Produktionsliste, Küchenpass, Wellenplan und Aufwand laden immer die Saison (`wellen_uebersicht`, `produktion_checkliste`, `wellen_vorschlag`).
- Ein Anlass ohne Saison lässt sich erfassen. Sein Bedarf wird gerechnet (`anlass_komponente_bedarf`, `produktionsliste_anlass`), erscheint aber in keiner Produktionsansicht.
- Abhaken (`produktion_aufgabe`) und Etiketten (`charge`, `etiketten_erstellen`) hängen an Saison und Welle.
- `anlass.vorlauf_tage` gibt es schon (Standard 1).

## Lösung

### 1. Kennzeichen am Anlass

- Neue Spalte `anlass.produktion` (Text, Pflicht, Standard `wellen`, erlaubt `wellen` oder `anlass`).
- Im Kopf des Anlasses ein Auswahlfeld «Produktion»: «in Wellen (Saison)» oder «pro Anlass (Kleinanlass)».
- Ein Anlass mit `produktion = 'anlass'` braucht keine Saison. Ist trotzdem eine gesetzt, bleibt er in allen Wellen-Views aussen vor (`service_komponente_bedarf` und alles, was darauf aufbaut, filtert auf `produktion = 'wellen'`).
- Kontrolle: Die Zahlen der Saison Winter 2026/27 bleiben nach der Migration gleich (11 Services, 82 Komponenten mit Welle, 2 Wellen im Vorschlag).

### 2. Produktionstag

- Produktionstag = frühestes Service-Datum des Anlasses minus `vorlauf_tage`.
- Ohne Service-Datum: Produktionstag leer, Hinweis «Service ohne Datum».
- Haltbar bis = Produktionstag (oder tatsächlicher Tag nach dem Abhaken) plus Haltbarkeit aus der Systemzuteilung. Ohne Zuteilung leer.

### 3. Checkliste pro Anlass

- Neue Tabelle `produktion_aufgabe_anlass` (Schlüssel `anlass_id`, `komponente_id`; Spalten wie `produktion_aufgabe`: `zustaendig`, `erledigt_am`, `erledigt_von`, `produziert_am`, `geaendert_am`, `geaendert_von`). RLS und Trigger wie bei `produktion_aufgabe` (Stempel, Rechte Stufe Küche).
- Neue View `produktion_checkliste_anlass` (`security_invoker = true`): eine Zeile pro Anlass, Komponente und Einheit, nur Anlässe mit `produktion = 'anlass'` und Status `bestaetigt` oder `durchgefuehrt`. Spalten: Anlass (Nummer, Name, Datum), Kategorie, Komponente, Menge total mit Einheit, Zeilen ohne Menge, Status der Zuteilung (offen, ok, Zukauf, vor Ort), Produktionstag, Haltbarkeit, haltbar bis, Zuständig, Erledigt, Rezept.
- Komponenten im Zukauf oder «à la minute vor Ort» stehen in der Liste, sind aber als solche gekennzeichnet, wie heute «ohne Welle».

### 4. Küchenpass

- Oben eine Umschaltung «Saison» und «Kleinanlässe». Die Wahl bleibt pro Gerät gespeichert.
- «Kleinanlässe» zeigt die kommenden Anlässe nach Produktionstag, darunter pro Anlass die Komponenten nach Kategorie. Vergangene Anlässe fallen 2 Tage nach dem Anlass weg.
- Pro Zeile wie bei den Wellen: Menge, Abhaken, «Produziert von», Link zum Rezept, Etiketten.
- Kopf pro Anlass: Name, Datum, Ort, Gäste und die Bemerkung des Anlasses (Allergien stehen dort).
- Bausteine aus dem Design System, keine neuen Farben. Bedienelemente mindestens 44 px.

### 5. Etiketten

- `charge` bekommt `anlass_id` (optional). Die Eindeutigkeit wird um `anlass_id` erweitert.
- Neue Funktion `etiketten_erstellen_anlass(p_anlass, p_komponente, p_anzahl, p_menge, p_einheit, p_produziert_am, p_verbrauchen_bis)`, gleiche Prüfungen und Rechte wie `etiketten_erstellen`.
- Auf dem Beutel-Etikett stehen Anlass und Datum an der Stelle von Spiel und Welle (`etikett_beutel` um Anlass ergänzen).
- Vorschlag Anzahl Beutel wie heute aus Menge und Beutelgrösse des Rezepts.

### 6. Leitstand

- «Nächster Anlass» berücksichtigt auch Kleinanlässe. Sonst keine Änderung.

## Nicht im Umfang

- Einkauf, Packliste, Kisten, Scannen und Aufwand pro Anlass.
- Fixe Positionen ohne Bezug zur Gästezahl (Getränke 2 l, Brot, Personalessen): bleiben in der Bemerkung.
- Geschirr pro Gericht: läuft über den bestehenden Teil «Geschirr» am Anlass, sobald die Stammdaten erfasst sind.

## Kontrollwerte (Anlass «Leidessen Roffi», 05.12.2026)

- Produktionstag 04.12.2026 (Vorlauf 1 Tag).
- 29 Zeilen in der Checkliste.
- Rindscarpaccio 0.99 kg, Pastinaken-Marroni-Suppe 1.98 l, Champagner-Risotto 1.2 kg (15 Portionen), Swiss Lachs 0.75 kg.
- Wellen der Saison unverändert (siehe Abschnitt 1).

## Umsetzung

1. Migration 52 `kleinanlaesse`: Spalte, Tabelle, Views, Funktion, RLS, Indizes auf Fremdschlüsseln. Typen neu erzeugen.
2. Kopf des Anlasses: Feld «Produktion».
3. Küchenpass: Umschaltung und Liste «Kleinanlässe», Etiketten-Dialog für Anlässe.
4. Tests: Views (Kontrollwerte oben), Rechte der Stufe Küche, Wellen unverändert.
5. Anleitung (`docs/anleitung.md`) und `docs/supabase.md` nachführen.
6. «Leidessen Roffi» auf «pro Anlass» stellen.
