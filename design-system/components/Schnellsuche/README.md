# Schnellsuche

Ein Suchfeld für die ganze App: tippen, mit den Pfeiltasten wählen, mit Enter springen. Öffnet über den Knopf «Suchen» in der Kopfzeile oder mit Cmd+K (Mac) bzw. Ctrl+K.

- Dialog oben im Bild (12 % vom oberen Rand, auf dem Handy direkt oben), höchstens 640 px breit. Grund abgedunkelt wie beim Dialog; Klick daneben, Escape oder das Kreuz schliessen.
- Das Feld hat keinen eigenen Rahmen; im Fokus eine Linie in `accent` darunter. Schrift 16 px, damit iOS beim Antippen nicht zoomt.
- Treffer in Gruppen (`groups`, z.B. Seiten, Anlässe, Rezepte, Gerichte, Komponenten). Gruppentitel im Stil `table-head`. Jede Zeile mindestens 44 px, links der Name, rechts in `ink-muted` die Einordnung (`meta`: Datum und Status, Produktnummer und Kategorie). Unter 760 px steht `meta` unter dem Namen.
- Der gewählte Treffer hat den Hintergrund `accent-tint` und links einen Strich in `accent`, wie `pl-pass--aktiv`. Maus und Pfeiltasten bewegen dieselbe Auswahl.
- Ohne Eingabe steht `hint` (was man eingeben kann), ohne Treffer `emptyText`, beim ersten Laden ein Skeleton.
- Die Komponente sucht nicht selbst: Die App liefert `groups` passend zu `query`. `onSelect(item, e)` bekommt den Treffer und ob Cmd/Ctrl gedrückt war (neuer Tab).
- Mikrofon: `mic={ active, onToggle }` zeigt einen Knopf im Feld. Beim Zuhören ist er in `accent` gefüllt und im leeren Feld steht «Ich höre zu …». Die Komponente nimmt nicht selbst auf: Die App startet die Erkennung und schreibt den Text in `query`. Ohne Spracherkennung im Browser `mic` weglassen. `note` steht unter dem Feld, z.B. warum das Mikrofon nicht geht.
- Zugänglichkeit: Feld als `combobox` mit `aria-activedescendant`, Treffer als `listbox` mit `option`; die Anzahl Treffer wird höflich vorgelesen.
- Im Druck ausgeblendet. Bewegung wie Dialog (`motion-base`, bei reduzierter Bewegung keine).

```js
h(Schnellsuche, { open, query, onQueryChange: setQuery, groups, hint: 'Name oder Produktnummer eingeben.', onSelect: (t) => location.href = t.href, onClose: () => setOpen(false) })
```
