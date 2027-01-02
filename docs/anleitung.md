# Anleitung Produktionsplaner

Stand: 19.11.2026. Kurze Bedienungsanleitung pro Modul.

## Navigation

Oben stehen sechs Bereiche. Die Seiten eines Bereichs erscheinen als Reiter direkt darunter.

| Bereich | Seiten |
| --- | --- |
| Leitstand | Leitstand |
| Verkauf | Offerten, Anlässe |
| Produktion | Produktionsplan, Ressourcen, Einkauf, Küchenpass |
| Küche | Rezepte, Katalog, Systemzuteilung |
| Auswertung | Rentabilität |
| Verwaltung | Stammdaten, Benutzer |

- Hat eine Seite mehrere Ansichten, stehen sie als zweite Reihe Reiter über dem Seitentitel: im Produktionsplan «Liste», «Wellen», «Aufwand aus Rezepten»; im Einkauf «Einkaufsliste», «Lieferanten», «Artikel zuordnen».
- Auf dem Handy steht oben nur «GAMMACATERING» und «Menü». «Menü» klappt die Bereiche und «Abmelden» auf.
- Rechts oben steht die eigene E-Mail-Adresse und «Abmelden».

## Grundsätze, die überall gelten

- **Die App rechnet nicht selbst.** Jede Zahl kommt aus der Datenbank. Neben berechneten Zahlen steht eine «Herleitung», die zeigt, wie sie entstanden ist.
- **Platzhalter statt Schätzung.** Fehlt ein Wert, steht `[Preis]`, `[Menge]` oder `[Datum]`. Ein Total erscheint erst, wenn alle Teile da sind.
- **Gestrichelt unterstrichen = Annahme.** Der Wert ist noch nicht bestätigt und muss geprüft werden.
- **Prüfhinweise (rot, gelb) sperren nichts.** Sie zeigen, wo etwas nicht plausibel ist.
- **Zusatzbedarf ist kein Fehler.** «+1 Freelancer» oder «+1 Miete» heisst nur: Das braucht es zusätzlich.
- **Drucken** geht auf den meisten Seiten über den Knopf «Drucken»; im Druckdialog lässt sich auch ein PDF sichern.
- **Speichern wird bestätigt.** Nach dem Speichern steht unter dem Seitentitel eine Zeile, was gespeichert wurde. Ein Fehler erscheint als Hinweis «Nicht gespeichert».
- **Ungespeicherte Änderungen:** Im Rezept und im Kopf des Anlasses steht neben «Speichern» der Hinweis «Ungespeicherte Änderungen», und der Browser fragt nach, bevor die Seite verlassen wird.
- **Tabellen sortieren:** In der Produktionsliste sortiert ein Klick auf den Spaltenkopf, der zweite Klick dreht die Richtung. Der Pfeil zeigt den Stand.

## Der Weg durch die App

1. **Offerte** schreiben und bestätigen. Daraus wird ein Anlass.
2. **Anlass** ergänzen: Services (Tage oder Spiele mit Gästezahl) und Menülinien.
3. **Produktionsplan** ansehen: Mengen pro Komponente, danach die Produktionswellen.
4. **Einkauf**: Einkaufsliste nach Lieferant mit Bestellschluss.
5. **Ressourcen**: Personal und Geräte pro Anlass.
6. **Rentabilität**: Deckungsbeitrag pro Anlass und Monatsergebnis.

Katalog, Systemzuteilung, Rezepte und Stammdaten sind die Grundlagen dafür.

## Anmelden

E-Mail-Adresse eingeben. In der E-Mail den Link öffnen und auf «Jetzt anmelden» klicken, oder den Code aus der E-Mail auf der Anmeldeseite eintippen. Link und Code gelten eine Stunde und nur einmal. Es gibt kein Passwort. Anmelden können sich nur bereits erfasste Benutzer. Abmelden geht auf jeder Seite oben rechts, auf dem Handy im «Menü».

## Leitstand

Zeigt, was ansteht. Jede Zeile führt mit einem Klick zur richtigen Seite.

- **Nächster Anlass** oben rechts, mit den Tagen bis zum Beginn.
- **Zu erledigen:** Komponenten ohne Systemzuteilung, Prüfhinweise, Stand der Checkliste (erledigt / alle Aufgaben), freigegebene Rezepte der Saison (freigegeben / alle Rezepte der Komponenten im Bedarf), Komponenten im Zukauf.
- **Produktionswellen:** Fortschritt pro Welle der Saison des nächsten Anlasses. «Ohne Welle» sind Komponenten im Zukauf, ohne Zuteilung oder nur vor Ort.
- **Anlässe der Saison** mit Datum; ein Klick öffnet den Anlass.
- **Zuteilung der Komponenten:** Anteile ok, offen, Zukauf.

## Offerten

Ersetzt das Verkaufstool.

1. In der Liste eine neue Offerte anlegen oder eine offene öffnen.
2. **Anlass und Kunde** ausfüllen: Kunde, Datum, Ort, Gäste, Saison, Angebotsform (z.B. 3-Gang-Menü, Buffet) und Betrieb. Der Betrieb bestimmt den Faktor (Catering 3.5, Theater Casino 4). Danach «Kopfdaten speichern»: Preise rechnen mit dem gespeicherten Stand.
3. **Gericht hinzufügen:** Gericht suchen, Gang wählen. Mehrere Gerichte im selben Gang teilen sich die Gäste gleichmässig; der Anteil lässt sich pro Gericht in Prozent ändern.
4. Rechts stehen **Preis pro Gast exkl. MWST**, **Total inkl. MWST** und der **Deckungsbeitrag**. Die Menge pro Gast kommt aus der Quantumtabelle, die Warenkosten aus dem Artikel oder, wenn keiner verknüpft ist, aus der Schätzung der Kategorie (dann als Annahme markiert).
5. **Offerte als PDF** öffnet die Kundenansicht zum Drucken.
6. **Offerte bestätigen** macht daraus einen bestätigten Anlass mit einer Menülinie «Menü» und einem Service.

## Anlässe

Ersetzt das Blatt «Spengler Cup» der Excel.

- **Liste:** alle Anlässe, filterbar nach Status.
- **Anlass bearbeiten:** Kopfdaten, Services und Menülinien.
  - **Service:** ein Tag oder ein Spiel mit Datum und Gästezahl. Das Datum braucht es für Wellen und Einkauf. Mit «Daten erfassen» lassen sich die Daten aller Services in einem Schritt eintragen.
  - **Menülinie:** ein Menü, das für einen oder mehrere Services gilt (z.B. «Spiel 1 und 6»). Gerichte kommen aus dem Katalog und bringen ihre Komponenten mit. Der Anteil sagt, wie viele Gäste das Gericht nehmen; die Menge pro Gast lässt sich pro Komponente ändern.
- **Geschirr und Besteck:** «Standard übernehmen» schlägt die Positionen für die Gänge des Menüs vor (aus den Stammdaten, je Angebotsform). Jede Position lässt sich bearbeiten: Stück pro Gast, Wechselfaktor, Reserve. Material für die Ausgabe (Platten, Wärmebehälter) als feste Stückzahl ohne Gang. Die Tabelle zeigt Bedarf, eigenen Bestand, Zusatzbedarf Miete, Körbe und Gewicht.
- **Getränke- und Barkarten:** Positionen mit Rubrik, Bezeichnung, Menge und Preis pflegen, umbenennen, drucken. Positionen ohne Preis werden angezeigt.

## Produktionsplan

**Produktionsliste**

- Zeigt pro Komponente die Menge für die ganze Saison, Haltbarkeit, Anzahl Wellen und den frühesten Start.
- **Suchen:** Das Suchfeld findet nach Komponente, Kategorie, Gericht, Gang und zuständiger Person, auch ohne Umlaute («bundner») und mit mehreren Wörtern.
- **Bearbeiten** öffnet die Zuteilung der Komponente rechts neben der Liste, mit Menge, Wellen, Start und Herleitung. Die Liste bleibt sichtbar, die gewählte Zeile ist markiert. Auf schmalen Bildschirmen (Handy, Tablet hochkant) öffnet sich stattdessen ein Dialog.
- Filter: Kategorie, Status, Spiel. Jedes Spiel wird einzeln gezeigt, mit eigener Menge, Datum und Anlieferung, auch wenn mehrere Spiele dasselbe Menü haben.
- Die Herleitung zeigt Gäste × Anteil × Menge pro Gast.
- «Abgleich mit der Excel» steht aufklappbar unter der Tabelle und vergleicht die Kontrollwerte (z.B. Bündner Trockenfleisch 181.5 kg). Zugeklappt zeigt die Zeile, ob alle Werte gleich sind. Stimmt etwas nicht, zuerst melden.
- Export als Excel (exportiert, was gerade angezeigt wird, also auch ein Suchergebnis), Drucken als PDF.
- **Erledigt:** Hat eine Komponente eine Welle oder keine (Zukauf, nur vor Ort), wird hier abgehakt. Bei mehreren Wellen steht der Stand («2 von 3 Wellen»); abgehakt wird dann im Wellenplan.
- **Zuständig** gilt hier für alle Wellen der Komponente.
- Steht neben dem Namen «Rezept Entwurf» oder «Rezept Geprüft», ist das verknüpfte Rezept noch nicht freigegeben.

**Aufwand aus Rezepten** (Reiter «Aufwand aus Rezepten»)

- Rechnet aus den verknüpften Rezepten: pro Welle die Durchgänge, die aktive Zeit, die Stunden pro Rolle und die Belegung der Geräte; pro Spiel die Gebinde, Gewicht und Volumen, die Zeit vor Ort und die Ausgabe.
- Der Status jeder Zeile sagt, was fehlt: kein Rezept, Menge fehlt, Füllmenge fehlt. Summen gelten nur für die gerechneten Komponenten.
- Gestrichelte Mengen sind Liter, als Kilogramm gerechnet (Annahme).
- Gestrichelte Zeiten, Durchgänge und Gebinde stammen aus einem Rezept, das noch nicht freigegeben ist. Summen mit solchen Werten sind ebenfalls gestrichelt und nennen die Anzahl («davon 3 aus nicht freigegebenem Rezept»). Die Tabellen «Stunden pro Rolle» und «Belegung der Geräte» zeigen sie in der Spalte «nicht freigegeben».

**Produktionswellen** (Reiter «Wellen»)

- Die App schlägt Wellen vor: Wie oft produziert wird, ergibt sich aus der Haltbarkeit und den Service-Daten.
- **Vorschlag übernehmen** speichert den Plan. Das ersetzt einen bestehenden Plan.
- Danach lässt sich pro Welle der Produktionstag ändern und eine Bemerkung setzen.
- **Erledigt** und **Zuständig** pro Komponente in jeder Welle. Im Dialog «Zuständig» lässt sich die Person gleich für alle Wellen der Komponente setzen.
- Hinweise oben zeigen, was fehlt: Services ohne Datum, Komponenten ohne Zuteilung.

### Auslastung

Planung › Auslastung zeigt pro Produktionstag, ob alles rechtzeitig kalt wird (Blastfreezer, Eiswasser), wie viele Leute es braucht und was noch einzuplanen ist. Lager und Eingeplantes sind abgezogen. «Einplanen» legt eine Lagerproduktion auf «Heute» dieses Tages. Unten stehen die Kühlgeräte und das Team; gestrichelte Werte sind Annahmen und lassen sich durch gemessene ersetzen. «Zu viel an Lager» zeigt, was kein Anlass mehr braucht, bevor es abläuft. «Rezepte prüfen» zeigt, was vor dem Anlass zu probieren ist.

### Gerichte ergänzen

Im Anlass führt der Hinweis «Gericht ohne Komponenten» auf «Gerichte ergänzen». Gleiche Gerichte aller Menülinien stehen dort nur einmal. «Erfassen» trägt die Komponenten in alle ein, «Nichts zu planen» nimmt sie aus der Liste (z.B. wenn der Service sie macht).

### Ort pro Service

Findet ein Service an einem anderen Ort statt als der Anlass, den Ort beim Service eintragen. Beim Packen gibt es dann pro Ort eine eigene Lieferung.

## Küchenpass

Für das Handy oder Tablet am Posten: eine Welle zum Abhaken.

- Beim Öffnen steht die erste Welle, in der noch etwas offen ist. Gibt es mehrere Wellen, lässt sich oben wechseln.
- Die ganze Zeile ist antippbar. Ein Häkchen gilt für diese Komponente in dieser Welle und erscheint auch im Wellenplan und in der Produktionsliste.
- Oben steht der Fortschritt (erledigt / alle). «Noch offen», «Erledigt» und «Alle» filtern die Liste.
- Nach dem Abhaken erscheint unten am Bildschirm eine Meldung mit «Rückgängig» (einige Sekunden).
- Klappt das Speichern nicht (z.B. kein Netz), geht das Häkchen zurück und unten steht «nicht gespeichert» mit «Nochmals versuchen». Die Meldung bleibt, bis sie geschlossen oder wiederholt wird.
- Unter dem Namen stehen Konservierung und Lagerart und die Haltbarkeit, gerechnet ab dem Produktionsdatum:
  - abgehakt: «produziert 22.12.2026 · haltbar bis 12.01.2027». Der Produktionstag ist der Tag des Abhakens; darum am Produktionstag abhaken.
  - noch offen, mit Datum im Wellenplan: «Produktion 23.12.2026 geplant · haltbar bis …».
  - noch offen, ohne Wellenplan: «Produktion spätestens 24.12.2026 · haltbar bis …».
  - Wird ein Häkchen am selben Tag zurückgenommen, gilt es als Versehen. Wird es später zurückgenommen und wieder gesetzt, bleibt der erste Produktionstag: das MHD wird dadurch nie länger.
  - **Nachproduktion:** Gibt es zu einer Zeile schon Beutel von einem früheren Tag, schlägt «Etiketten» das heutige Produktionsdatum vor; das Verbrauchsdatum rechnet ab heute. Das frühere Datum nur wählen («Wann produziert?»), wenn die Ware damals produziert wurde, z.B. als Ersatz für ein beschädigtes Etikett.
- «Rezept» öffnet die Rezeptkarte; von dort führt «Zurück zum Küchenpass» zur selben Welle.
- **In Stück planen:** in «Einplanen» und «Produkt einplanen» die Einheit kg, Liter oder Stück wählen. Bei Stück das Gewicht pro Stück eintragen (einmal pro Produkt): damit rechnet der Planer in kg um, für Lager, Bedarf und Einkauf. Ohne Gewicht lässt sich auch planen, dann fehlt nur die Umrechnung.
- «Etiketten» (bei abgehakten Zeilen, im Filter «Erledigt» oder «Alle»): schlägt die Anzahl Beutel vor (pro Spiel aufgerundet) und zeigt das Etikett als Vorschau. Die Einheit der Menge (kg, Liter oder Stück) ist wählbar; vorgewählt ist die geplante. «Etiketten anlegen» legt die Beutel mit Seriennummer im Lager an. Gedruckt wird, sobald der Drucker angeschlossen ist. Die Füllmenge pro Beutel wird am Rezept gepflegt (Karte «Planung»).
- Die Liste lädt jede Minute nach und immer, wenn die App wieder in den Vordergrund kommt. Oben steht «Stand» mit der Uhrzeit; «Aktualisieren» lädt sofort. So sieht man, was andere inzwischen abgehakt haben.
- **Teilmengen:** Ist eine Komponente erst teilweise produziert (z.B. 40 von 99 kg Kartoffelgratin), «Teilmenge» antippen, die produzierte Menge eintragen und speichern. Die Zeile bleibt offen und zeigt «40 von 99 kg produziert, Rest 59 kg» mit Balken. Weitere Teilmengen kommen dazu; ist der Rest gedeckt, ist «Damit fertig» vorgeschlagen und hakt die Zeile gleich ab. Jede Teilmenge hat in der Liste des Dialogs eigene «Etiketten» (Produktionstag = Tag der Teilmenge), auch bevor die Zeile fertig ist. Eine Teilmenge ohne Etiketten lässt sich löschen. Die Produktionsliste zeigt den Stand unter der Komponente, der Leitstand unter «Teilweise produziert».
- Zuständig und Termine werden im Wellenplan geändert.
- **Auf den Home-Bildschirm:** In Safari «Teilen» → «Zum Home-Bildschirm». Die App startet dann direkt auf «Heute».

### Kleinanlässe

Kleine Anlässe (z.B. ein Leidessen) laufen nicht über die Wellen der Saison, sondern werden für sich produziert, kurz vor dem Anlass.

- **Anlass als Kleinanlass kennzeichnen:** im Anlass oben «Produktion: pro Anlass (Kleinanlass)» wählen und speichern. Ein Kleinanlass hat keine Saison; das Feld «Saison» verschwindet. Er zählt dann nicht mehr für Wellen, Einkauf, Packliste und Lagerbedarf der Saison, sondern hat überall seinen eigenen Platz (siehe unten).
- **Im Küchenpass** oben «Kleinanlässe» wählen (die Wahl bleibt auf dem Gerät). Es erscheinen die bestätigten oder durchgeführten Kleinanlässe nach Produktionstag; zwei Tage nach dem Anlass fallen sie weg. Gibt es mehrere, lässt sich oben wechseln.
- Kopf: Name, Datum, Ort, Gäste und Produktionstag (erster Service minus Vorlauf). Die Bemerkung des Anlasses (z.B. Allergien) steht darunter.
- Pro Komponente: Menge aus dem Menü des Anlasses, abhaken, «Rezept», nach dem Abhaken «Etiketten» – wie bei den Wellen. Zukauf, «à la minute vor Ort» und «Systemzuteilung offen» sind gekennzeichnet.
- Ohne Systemzuteilung fehlt die Haltbarkeit («haltbar bis [Haltbarkeit]»); ohne Füllmenge pro Beutel am Rezept gibt es keinen Vorschlag für die Anzahl Beutel. «Zuteilen» neben der Zeile öffnet die Systemzuteilung direkt bei dieser Komponente; oben führt «Zurück zum Küchenpass» wieder zum Anlass.
- **Produktionsliste:** oben «Kleinanlässe» wählen. Pro Anlass alle Komponenten mit Menge, Konservierung, Status der Systemzuteilung und Haltbarkeit; «In der Systemzuteilung erfassen» öffnet die Systemzuteilung gefiltert auf die Komponenten dieses Anlasses.
- **Einkauf:** oben unter «Einkauf für» den Kleinanlass wählen. Der Bedarf gilt am Produktionstag; Lieferung und Bestellschluss rechnen wie bei den Wellen.
- **Packliste, Codes und Scannen:** den Service des Kleinanlasses wählen (z.B. «Leidessen Roffi · Apéro riche»); Kisten, Verladen, Ankunft und Transporttemperatur funktionieren wie bei einem Spiel. Gescannt werden etikettierte Beutel (Systemzuteilung «ok» mit Haltbarkeit); alles andere steht in der Scan-App als Position zum Abhaken (siehe «Scannen: Packen nach Packliste»).
- **Ressourcen:** Personal, Geräte und Kosten werden pro Anlass erfasst, auch für Kleinanlässe.
- Nicht dabei: Wellenplan und «Aufwand aus Rezepten» (laufen pro Saison).
- **Im Leitstand** stehen die kommenden Kleinanlässe in der Seitenspalte unter «Kleinanlässe». Antippen öffnet den Küchenpass direkt bei diesem Anlass.

## Lager

Alle etikettierten Beutel mit Seriennummer. Der Bestand entsteht, wenn im Küchenpass Etiketten angelegt werden. Darunter steht der Zukauf pro Lagerort (z. B. Economat).

- Oben: Beutel im Lager, Produkte mit Bestand, was in höchstens 3 Tagen abläuft, was abgelaufen ist. Abgelaufene Beutel zählen nicht zum Bestand.
- Ein Klick auf ein Produkt zeigt seine Beutel, die zuerst ablaufenden zuoberst.
- **Produkt einlagern:** für den Anfangsbestand oder Produktion ausserhalb des Wellenplans. Das Produktionsdatum gilt als Annahme.
- **Ausbuchen:** pro Beutel, mit Grund. «Nicht produziert» (zu viele Etiketten angelegt) darf jede angemeldete Person; Ware entsorgen dürfen nur Admins. Mehrere überzählige Etiketten auf einmal: am Handy unter «Scannen», Stufe «Etiketten löschen».
- **Zukauf:** Menge und Datum der letzten Zählung aus der Inventur, auch wenn sie noch nicht gebucht ist. Was danach verbraucht oder geliefert wird, zieht der Planer nicht ab und zählt es nicht dazu. Was neu nicht gezählt ist, bleibt mit dem alten Datum stehen; mit 0 gezählt fällt es weg.
- **Lagerliste drucken:** alle Beutel und der Zukauf pro Lagerort auf einem eigenen Blatt, mit Kästchen und Platz für die gezählte Zahl und eine Bemerkung. Gebucht wird damit nichts. «Auf dem iPad zählen» öffnet dieselbe Liste zum Antippen (Inventur).
- **Inventar** (nur wer Preise sieht): die Inventare aller Monate mit Menge, Preis und Warenwert. Oben den Monat wählen, dann «Drucken» (A4) oder «Excel». Der Druck zeigt, was gerade angezeigt ist; das Excel enthält immer alles. Mit 0 Gezähltes steht nicht auf der Inventarliste. Ein Monat erscheint, sobald dafür eine Inventur gestartet ist, bis zum Buchen als Entwurf.
- **Bedarf der Spiele:** pro Spiel, was gebraucht wird und was dafür im Lager liegt. «Fehlt noch» ist kein Fehler. Derselbe Beutel steht bei jedem Spiel, für das er reicht.

## Packen: Lieferung, Kisten, Rollwagen

Unter «Heute» › «Packen», am besten am iPad. Geht nur mit Netz.

- **Etiketten auf Vorrat:** Stapel TK oder gekühlt drucken und an die leeren IFCOs hängen. Neutral, nur Nummer und QR-Code. Kommt die Kiste zurück, gilt das Etikett wieder.
- **Lieferung öffnen:** eine Lieferung ist alles, was am gleichen Tag an den gleichen Ort geht, auch über mehrere Services.
- **In Kisten:** Etikett der Kiste einmal scannen oder die Nummer tippen. Produkt antippen: der Planer bucht die nötigen Beutel, älteste zuerst. Mit − und + weniger oder mehr. Der Planer rundet auf ganze Beutel auf; fehlen höchstens 10 % vom ganzen Bedarf des Produkts, nimmt er einen Beutel weniger, warnt mit «Knapp» und zählt das Produkt als gepackt. Zukauf kommt mit seiner Menge in die Kiste. «Kiste voll»: die Kiste steht auf der offenen Palette oder dem offenen Rollwagen.
- **Direkt auf den Rollwagen** (kleine Anlässe): «Direkt auf Rollwagen», dann Produkte einzeln antippen oder «Alles auf den Rollwagen». Kein Kisten-Etikett, kein Scan. Kisten und lose Ware dürfen auf denselben Wagen.
- **Patisserie und Desserts** packt die Patisserie selbst: eigener Abschnitt unten mit eigenem Stand (Knopf «Zu Patisserie und Desserts»). «Küche: alles auf den Rollwagen» lässt sie weg, sie hat ihren eigenen Knopf. Was dazugehört, steht in der Systemzuteilung (Posten Patisserie).
- **Fertig:** das Etikett für den Wagen geht an den Drucker, die Packliste mit Gesamtgewicht öffnet sich. Zweimal drucken: ein Blatt an den Wagen, eines für den Transport. «Öffnen» macht den Wagen wieder auf, solange er nicht angekommen ist.
- **Gewicht:** Inhalt und Kiste, 1 l = 1 kg angenommen. Fehlt die Tara von Palette oder Rollwagen, steht «[Tara]»; eintragen unter Stammdaten › Gebinde.
- **Empfang ohne Anmeldung:** QR-Code am Wagen mit der Handykamera scannen. Was fehlt antippen, bestätigen. Die Küche sieht es auf «Heute» unter «Beim Empfang fehlt». Die Seite zeigt nur diesen Wagen, ohne Preise, bis 14 Tage nach der Lieferung. Die Temperatur steht nicht dort, sie wird weiterhin unter «Temperaturen» eingetragen.
- Rückschub, Abschluss und die Packliste pro Service bleiben unter «Packliste pro Service» und «Scannen».

## Scannen: Packen nach Packliste

Am Handy unter «Scannen», wie Einkaufen mit Einkaufszettel.

- Oben **Anlass und Service** wählen; hinter jedem steht der Stand, z.B. «3 von 30 Positionen». Beim Spengler Cup wird weiterhin pro Spiel gepackt.
- **Packen** öffnet zuerst die **Packliste**: alle Positionen des Services, gruppiert nach Lagerung (0–2 °C, TK, Economat) wie Regale. Oben der Fortschritt mit Balken. «Noch offen» blendet Erledigtes aus.
- **Ohne Scan (am schnellsten):** Kästchen antippen, sobald ein Produkt gepackt ist. Der Planer bucht die ältesten Beutel, legt Kisten an (höchstens 25 kg, TK getrennt) und zeigt, was in welche Kiste gehört und was fehlt. «Alles gepackt» bucht einen ganzen Lagerort. «Rückgängig» nimmt den letzten Tipp zurück. Zum Schluss «Kisten fertig: Etiketten»: alle Kisten-Etiketten stehen auf «Heute» unter «Zu drucken». Geht nur mit Netz. Wer andere als die ältesten Beutel nimmt, scannt besser.
- **Beutel mit Etikett scannen:** «Scannen», Kiste oder Kühlbox wählen (Etikett scannen oder «Neue Kiste»), dann die Beutel scannen. Die Zeile zeigt «4.00 von 12.00 kg · 2 Beutel · in Kiste 1 · im Lager 5» mit Balken und hakt sich selbst ab, sobald das Soll erreicht ist. «im Lager» zählt nur Beutel, deren Verbrauchsdatum bis zum Service reicht. Der zuletzt gescannte Beutel ist in der Liste hervorgehoben.
- **Positionen ohne Etikett** (Zukauf, vor Ort, Systemzuteilung offen, lose gelagert): Häkchen antippen. «Lose gelagert» ist Ware ohne Beutel, z.B. im GN; der Schalter «Ohne Etikett» steht in der Systemzuteilung unter Lagerung. Ist gerade eine Kiste gewählt, kommt die Position in diese Kiste («in Kühlbox 2»), sonst steht sie ohne Kiste. Nochmals antippen nimmt das Abhaken zurück, solange die Kiste offen ist. Abhaken geht nur mit Netz.
- Alle Positionen zählen zum Fortschritt, auch «vor Ort» und «Systemzuteilung offen» (Entscheid 02.12.2026). Offene Positionen sind kein Fehler; «Packen beenden» geht jederzeit.

**Rückschub nach dem Anlass** (Stufe «Rückschub», nur mit Netz):

- Zurückgekommene Beutel scannen (eine Kiste zu scannen ist nicht nötig). Die App bucht nach den Regeln vom 02.12.2026:
  - gekühlt (und Economat): zurück ins Lager, gleiches Verbrauchsdatum;
  - TK: die App fragt «Noch gefroren» oder «Aufgetaut». Gefroren: zurück, gleiches Datum. Aufgetaut: entsorgen;
  - TK Hot-Fill (Produktionssystem HF) aufgetaut: zurück, verbrauchen bis höchstens 20 Tage ab dem Tag des Auftauens (Feld «Aufgetaut am», Vorschlag: Tag des Services), nie über das bisherige Datum hinaus. Es entsteht ein Druckauftrag für ein neues Etikett;
  - abgelaufen: entsorgen.
- «Liste» zeigt pro Produkt «2 von 3 Beutel zurück · 1 entsorgt · 1 offen». Nicht zurückgescannte Beutel gelten beim Abschluss des Services als verbraucht.
- Positionen ohne Etikett (z.B. Milch) bekommen unter «Ohne Etikett: Restmenge» die zurückgekommene Menge (0 = nichts zurück).

**Etiketten löschen** (Stufe «Etiketten löschen», nur mit Netz; nicht für die Stufe «Scannen»):

- Für Etiketten, die gedruckt wurden, zu denen es aber keinen Beutel gibt (zu viele angelegt, Produkt nicht produziert). Anlass und Service spielen dafür keine Rolle.
- Etiketten nacheinander scannen. Jeder Scan merkt den Beutel nur vor: «Orecchiette · 1.00 kg vorgemerkt. 3 Etiketten zum Löschen.» Vorgemerkt wird nur, was im Lager liegt; ein Beutel in einer Kiste muss zuerst ausgepackt werden.
- «Liste» zeigt die vorgemerkten Etiketten pro Produkt und einzeln; «Entfernen» nimmt einen falsch gescannten Beutel wieder heraus.
- «n Etiketten löschen» fragt einmal nach und bucht dann alle mit dem Grund «nicht produziert» aus (Zustand «entsorgt», mit Benutzer in der Lagerbewegung). Das lässt sich in der App nicht rückgängig machen. Lehnt die Datenbank einen Beutel ab, bleibt er mit ihrer Meldung in der Liste.
- Beim Beenden ohne «Löschen» verfällt die Liste, die Beutel bleiben im Lager. Ware entsorgen (abgelaufen, beschädigt, Qualität) geht weiterhin nur auf der Seite «Lager» und nur für Admins.

## Inventur

Unter «Scannen» › «Inventur», unabhängig vom Anlass. Zählen dürfen alle, auch mehrere gleichzeitig; buchen kann nur ein Admin.

1. **Starten:** Stichtag wählen, «Inventur starten». Es gibt immer nur eine offene Inventur.
2. **Zählen:** Lagerort wählen. Stimmt die Zahl der Beutel, «Stimmt» antippen, sonst mit − und + oder durch Eintippen ändern und «Speichern». Liegt etwas hier, das nicht auf der Liste steht: «Weiteres Produkt». «Ohne Lagerort» zeigt Produkte, die noch keinem Ort zugeteilt sind; der Ort, an dem zuerst gezählt wird, wird ihr Lagerort.
3. **Scannen** nur, wo die Zahl nicht stimmt: gescannte Beutel werden sicher nicht ausgebucht, irrtümlich ausgebuchte kommen zurück. Die Anzahl wird trotzdem auf der Liste eingetragen.
4. **Zukauf und Rohware:** Artikel suchen, Anzahl und Inhalt pro Gebinde eintragen (3 Säcke zu 5 kg = 15 kg). Was nicht in der Preisliste steht, lässt sich mit eigenem Namen eintragen, ohne Preis.
5. **Abschliessen:** Differenzen, abgelaufene Beutel und auffällige Beutelgewichte prüfen, dann «Inventur buchen». Fehlende Beutel werden ausgebucht (die ältesten zuerst), abgelaufene entsorgt. Was nicht gezählt ist, bleibt im Bestand.

**Excel** für die Buchhaltung (nur wer Preise sieht): vor dem Buchen als Entwurf, danach endgültig unter «Gebuchte Inventuren». Der Wert der Eigenproduktion kommt aus den Warenkosten des Rezepts, der von Zukauf aus der Preisliste; fehlt der Preis, steht «[Preis]», und oben steht, wie viele Positionen das sind.

Ohne Netz: Zählungen bleiben auf dem Gerät gespeichert und werden nachgesendet. Die Seite muss dafür vorher mit Netz geöffnet worden sein; gebucht wird nur mit Netz.

## Systemzuteilung

Ersetzt die Kategorienblätter der Excel.

- Liste aller Komponenten mit Status: **offen** (noch nicht zugeteilt), **ok**, **Zukauf** (CF-Stufe 4 oder 5).
- Suchen und filtern nach Kategorie, Status und Prüfhinweisen.
- **Bearbeiten** öffnet die Zuteilung rechts neben der Liste (auf schmalen Bildschirmen als Dialog): Produktionssystem, Lagerung (0–2 °C, TK, Economat = trocken bis 18 °C, Tage), Regeneration und CF-Stufe. Speichern rechnet Status und Prüfhinweise neu.
- Hat inzwischen jemand anderes dieselbe Komponente geändert, wird nicht überschrieben; die App lädt den neuen Stand.

## Katalog

Die Gerichte der Winter Collection mit ihren Komponenten.

- Gericht suchen oder nach Kategorie filtern.
- Rechts stehen die Komponenten des Gerichts und das Quantum pro Gast je Angebotsform.
- Die Verknüpfung Gericht ↔ Rezept gibt es in der App noch nicht.

## Rezepte

- **Liste links:** Gerichte und Komponenten, mit Suchfeld nach Name oder Kategorie und Filter nach Status. «+ Rezept» legt ein neues an.
- **Status und Freigabe:** Jedes Rezept ist Entwurf, Geprüft oder Freigegeben. Der Status steht auf der Rezeptkarte und auf der Pflegeseite, daneben die Knöpfe. «Geprüft» darf jede angemeldete Person setzen, wenn Mengen, Zeiten und Rollen in der Küche geprüft sind. «Freigeben» und eine Freigabe zurücknehmen («Zurück auf Entwurf») dürfen nur Administratoren. Beim Speichern bleibt der Status, wie er ist. Solange ein Rezept nicht freigegeben ist, sind seine Werte im Aufwand gestrichelt wie Annahmen.
- **Rezeptkarte:** Zutaten und Zubereitung, Zeiten, Geräte, «Besonders zu beachten», offene Punkte.
- **Skalieren:** oben eine Voreinstellung wählen oder eine eigene Zahl eingeben. Ein Gericht skaliert nach Portionen, eine Komponente nach Chargen. Zeiten werden nicht skaliert.
- **Bearbeiten** öffnet die Pflegeseite:
  - Kopf: Name, Untertitel, Quelle, Typ, Kategorie, Basisportionen oder Ergibt-Menge, Notizen.
  - **Basiszutat:** die Zutat, die als 100 % gilt. Erst damit erscheinen die Prozentwerte.
  - Zutaten: Bezeichnung, Menge in Gramm, Notiz (Originalangabe wie «2 EL»), Annahme. «+ Zutat» fügt hinzu, «Entfernen» löscht.
  - Schritte: Text, Gerät, Temperatur, Minuten aktiv und unbeaufsichtigt, HACCP.
  - Offene Punkte lassen sich als erledigt abhaken.
  - **Planung: Gebinde und Service:** Gebinde (IFCO-Box), Verpackung, Füllmenge pro Gebinde in Gramm und der Aufwand für die Ausgabe in Minuten pro 100 Portionen.
  - **Pro Schritt:** Ort (Zentralküche, vor Ort, Logistik), Rolle, Rüstzeit (einmal) und Menge pro Durchgang. «aktiv» und «unbeaufsichtigt» gelten pro Durchgang. Regenerieren vor Ort ist ein eigener Schritt mit Ort «vor Ort».
- **Karte «Planung»** auf der Rezeptkarte: zeigt, was für die Berechnung noch fehlt, und die Systemzuteilung der verknüpften Komponenten. Mit «+ Komponente verknüpfen» wird das Rezept einer Komponente im Katalog zugeordnet.
  - Gespeichert wird alles zusammen mit «Speichern». Entfernte Zeilen sind erst dann gelöscht.
  - **Rezept löschen** steht unten auf der Pflegeseite und ist nur für Administratoren sichtbar. Es löscht endgültig. Ein Rezept, das im Katalog, in der Systemzuteilung, in einem Anlass oder in einem anderen Rezept verwendet wird, lässt sich nicht löschen; die App nennt die Stelle.
- Bei importierten Rezepten fehlen oft Grammangaben, Basiszutat und Ergibt-Menge. Das steht pro Rezept unter «Offene Punkte».

## Einkauf

**Einkaufsliste**

- Zeigt pro Lieferant und Artikel, was für welche Welle oder welchen Anlass zu bestellen ist, mit Liefertermin und Bestellschluss.
- Oben: nächster Bestellschluss und Warenkosten der verknüpften Artikel.
- **Noch nicht verknüpft:** Komponenten ohne Hauptartikel. Mit «Zuordnen» einen Artikel wählen, dann erscheint die Komponente in der Liste.
- **Zukauf ohne Artikel:** Zukauf-Komponenten, die noch keinen Artikel haben.
- Solange der Wellenplan nicht übernommen ist, rechnet die Liste mit dem Vorschlag.

**Artikel zuordnen** (Reiter «Artikel zuordnen»)

- Zeigt alle Komponenten der Saison ohne Hauptartikel, je mit bis zu drei Vorschlägen aus der Preisliste (ähnlicher Name, Prozentzahl = Ähnlichkeit).
- Ein Klick auf den Vorschlag ordnet zu. Passt keiner: «Artikel suchen».
- Ein ähnlicher Name ist noch nicht der richtige Artikel: vor dem Klick prüfen. Ändern lässt sich die Zuordnung in der Einkaufsliste unter «Verknüpfte Komponenten».

**Lieferanten** (Reiter «Lieferanten»)

- Lieferant erfassen mit Liefertagen, Bestellschluss (Stunde), Vorlauf in Tagen, Telefon und E-Mail.
- Artikel einem Lieferanten zuordnen: nach Namen oder Preisliste filtern und zuweisen.

## Ressourcen

Personal, Geräte und Kalkulation pro Anlass.

1. Oben den Anlass wählen.
2. **Personal:** Rolle, Einsatz, Anzahl eigen, Anzahl Freelancer, Stunden pro Person. Die Kosten rechnen sich aus dem Lohnsatz der Rolle.
3. **Geräte:** Gerät und Anzahl. Reicht der eigene Bestand nicht, weil mehrere Anlässe gleichzeitig laufen, zeigt die App den Zusatzbedarf als Miete.
4. **Kalkulation:** pro Kostenart der berechnete Wert, daneben «Plan von Hand» und «Ist». Der Umsatz kommt aus der Offerte, sonst von Hand.

## Rentabilität

- Monat wählen: Umsatz, Deckungsbeitrag, Betriebsergebnis und Break-even-Umsatz.
- Darunter die Anlässe des Monats mit Deckungsbeitrag und Fixkosten-Anteil; «Kalkulation» springt zum Anlass in den Ressourcen.
- Ist ein Anlass unvollständig (z.B. Umsatz fehlt), gibt es kein Monatstotal. Die App sagt, was fehlt.
- «Kostensätze pflegen» führt zu den Stammdaten.

## Stammdaten

Lohnsätze pro Rolle, Strompreis, Fixkosten pro Monat, Geräte (Bestand, Mietpreis) und Einstellungen. Mit «+ …» erfassen, mit «Bearbeiten» ändern oder löschen. Solange hier nichts steht, zeigen die Kosten `[Preis]`.

## Benutzer

Nur für Administratoren.

- **Zugang anlegen:** Name und E-Mail eingeben. Die Person öffnet danach gamma.atoll-os.com und lässt sich mit dieser Adresse einen Anmeldelink schicken. Ein Passwort gibt es nicht.
- **Sperren und Entsperren:** nimmt den Zugang weg, ohne Daten zu löschen.
- **Stufe ändern:** Jeder Zugang hat eine von drei Stufen. Den eigenen Zugang kann man weder sperren noch herabstufen. Eine neue Stufe gilt, sobald die Person die App neu lädt.

| Stufe | Sieht | Darf |
| --- | --- | --- |
| Admin | alles | alles, dazu Benutzer verwalten, Rezepte löschen, Ware entsorgen |
| Benutzer | alles ausser der Benutzerverwaltung | planen, Rezepte schreiben, einkaufen, offerieren |
| Küche | Leitstand, Anlässe, Produktionsplan, Einkaufsliste, Küchenpass, Lager, Rezepte, Katalog, Systemzuteilung – ohne Preise | abhaken, Etiketten anlegen, einlagern, «nicht produziert» ausbuchen |

Ein neuer Zugang hat die Stufe «Benutzer». Für Mitarbeitende in der Produktion nach dem Anlegen auf «Küche» stellen.

## Womit anfangen

Diese Daten fehlen noch und bringen am meisten:

1. Datum der 11 Spiele des Spengler Cup (Anlässe → Services).
2. Lieferanten mit Liefertagen, dann Hauptartikel pro Komponente (Einkauf).
3. Lohnsätze, Strompreis, Fixkosten, Gerätebestand (Stammdaten).
4. Bei den Rezepten: Basiszutat, Ergibt-Menge und Mengen in Gramm.
