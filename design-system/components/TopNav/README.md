# TopNav

Hauptnavigation oben mit den fünf Bereichen der App. Ersetzt in der App die SideNav.

- Links die Marke (Komponente Brand, `brandSrc` für die Bildmarke, `company` Standard «GAMMA Catering») als Link zum Leitstand, daneben die Bereiche in Grossbuchstaben, rechts `actions` (Konto, Abmelden).
- Jeder Eintrag mit `farbe` trägt einen Strich in seiner Bereichsfarbe; der aktive ist ganz gefüllt (`on-bereich` als Schrift) und hat `aria-current="page"`.
- Unter 760 px stehen nur Marke und Button «Menü» (`aria-expanded`); Bereiche und `actions` klappen darunter auf.
- Bereiche: Heute, Anlässe, Planung, Rezepte, Verwaltung (Quelle: `app/lib/navigation.ts`, `GRUPPEN`).
- Wird nicht gedruckt.
- Bleibt ab 761 px beim Scrollen oben stehen (`topnav-height`). In `actions` steht das UserMenu.
