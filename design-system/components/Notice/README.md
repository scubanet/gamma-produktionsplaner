# Notice

Hinweis-Box für Dinge, die jemand erledigen oder wissen muss, ohne dass etwas blockiert.

- `tone` gibt die Farbe nach Bedeutung: `ok` gelungen (grün), `info` zur Kenntnis (blau), `warn` bitte prüfen (gelb: `notice-bg`, `notice-border`, `notice-ink`), `critical` Fehler (rot). Links ein Strich in `status-*-mark`.
- Ohne `tone`: rot bei `role="alert"`, sonst gelb. Erfolgsmeldungen («Gespeichert») brauchen `tone="ok"`.
- Titel nennt die Anzahl («2 Hinweise»), Liste mit konkreten Handlungen und Fristen.
- Für echte Fehler `StatusPill critical` am betroffenen Objekt statt Notice.
- `role="alert"` für Fehler, die nach einer Aktion erscheinen (z.B. «Nicht gespeichert» im Dialog), damit Screenreader sie vorlesen.
- `detail` nimmt die technische Meldung auf. Sie steht aufklappbar unter «Technische Angaben», nie im Haupttext; dort steht ein klarer Satz (in der App aus `lib/fehler.ts`).
