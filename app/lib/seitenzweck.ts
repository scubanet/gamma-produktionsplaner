// Ein Satz pro Seite im Menü: wofür die Seite da ist (Durchsicht 17.12.2026, U3). Steht unter dem Seitentitel.
// Neue Seite im Menü (lib/navigation.ts) braucht hier einen Eintrag; der Test tests/seitenzweck.test.ts prüft das.
// Seiten, die schon einen eigenen erklärenden Untertitel haben, stehen in MIT_EIGENEM_SATZ.

export const ZWECK: Record<string, string> = {
  "/": "Überblick für die Planung: was diese Woche ansteht, was noch zu erledigen ist und wie weit die Produktion pro Welle ist.",
  "/heute/": "Was heute in Hünenberg zu produzieren, aufzutauen und zu erledigen ist. Abgehakt wird hier, mit Kürzel.",
  "/kueche/": "Alle Komponenten der Saison auf einen Blick, nach Kategorie: abhaken, Etiketten drucken und Mengen prüfen.",
  "/anlaesse/": "Alle Anlässe mit Datum, Gästen und Status. Ein Anlass enthält Menülinien, Services und Gerichte.",
  "/offerten/": "Offerten für Kunden mit Gerichten und Preisen, als PDF zum Verschicken.",
  "/ressourcen/": "Pro Anlass: Personal, Geräte, Geschirr und Kosten, aus den Rezepten gerechnet.",
  "/produktion/": "Alle Komponenten mit Menge, Systemzuteilung und Zuständigkeit. Hier wird geplant; produziert wird nach «Heute» und dem Küchenpass.",
  "/produktion/wellen/": "Wann welche Komponente produziert wird. Die Wellen ergeben sich aus Haltbarkeit und Anlassdaten der Saison.",
  "/produktion/aufwand/": "Arbeits- und Gerätezeit aus den Arbeitsschritten der Rezepte: Produktion pro Welle, Logistik und Service pro Spiel.",
  "/einkauf/": "Was für die Saison oder einen Kleinanlass einzukaufen ist, über die Rezepte zusammengezählt.",
  "/rentabilitaet/": "Umsatz, Kosten und Ergebnis pro Monat aus den bestätigten und durchgeführten Anlässen.",
  "/rezepte/": "Alle Rezepte mit Zutaten und Zubereitung. Mengen gelten für 10 Portionen, bei Grundrezepten für die Charge.",
  "/katalog/": "Alle Gerichte mit ihren Komponenten und dem Quantum pro Gast. Anlässe stellen ihre Menüs aus diesen Gerichten zusammen.",
  "/systemzuteilung/": "Pro Komponente: wie sie produziert, gelagert und regeneriert wird und wie lange sie hält. Daraus entstehen Wellen und Haltbarkeit auf den Etiketten.",
  "/stammdaten/": "Saisons, Lohnsätze, Fixkosten und Geräte. Kalkulation und Rentabilität rechnen mit diesen Werten.",
  "/einkauf/lieferanten/": "Lieferanten mit Bestellweg, Liefertagen und Bestellschluss. «Bestellen» richtet sich nach diesen Angaben.",
  "/einkauf/preisliste/": "Preise der Lieferantenartikel. Fehlt ein Preis, steht in der Kalkulation [Preis].",
  "/einkauf/zuordnen/": "Jeder Komponente einen Hauptartikel geben. Er gilt auf der Einkaufsliste, solange die Zutaten ihres Rezepts nicht verknüpft sind.",
  "/einkauf/zutaten/": "Zutaten der Rezepte mit Lieferantenartikeln verknüpfen. Dann rechnen Einkaufsliste und Warenkosten mit dem richtigen Artikel.",
  "/benutzer/": "Zugänge anlegen, Stufe festlegen (Admin, Planer, Küche, Scannen) und das Bestellen freischalten.",
};

/** Menüseiten, deren Kopf schon einen eigenen erklärenden Satz hat (pl-sub oder pl-lead). */
export const MIT_EIGENEM_SATZ = ["/packen/", "/lager/", "/temperatur/", "/einkauf/morgen/", "/bestellen/", "/produktion/stand/", "/produktion/vorausplanung/", "/produktion/auslastung/", "/produktion/kontrolle/", "/heute/routinen/"];

export const zweck = (seite: string): string | null => ZWECK[seite] ?? null;
