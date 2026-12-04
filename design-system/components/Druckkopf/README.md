# Druckkopf

Kopf auf jedem A4-Blatt, das die App druckt (Produktionsliste, Rezept, Tagesliste, Offerte, Karten, Packliste …). Am Bildschirm unsichtbar.

- Links die Bildmarke mit «GAMMA Catering · Produktionsplaner» (wie `Brand`), rechts «Gedruckt TT.MM.JJJJ HH:MM» und «von Name».
- Die Seitenzahl «Seite x von y» steht unten rechts über `@page` (Chrome und Edge; Safari druckt ohne Seitenzahl).
- Einmal im Gerüst der App gesetzt, nicht pro Seite. Seiten ohne Gerüst (Offerte für den Kunden) setzen ihn nicht.
- `gedruckt` ist Text, den die App beim Drucken setzt (Ereignis `beforeprint`), damit die Uhrzeit stimmt.

```jsx
<Druckkopf brandSrc="/brand/bildmarke-web.png" brandMono gedruckt="05.12.2026 07:40" von="Dominik Weckherlin" />
```
