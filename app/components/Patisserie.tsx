"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Button } from "@/lib/planer";
import { supabase } from "@/lib/supabase";
import { alleSeiten } from "@/lib/seiten";
import {
  hinweisText, istPatisserieKomponente, istPatisserieProdukt, istPatisserieRezept, kennungAus, kennungLesen, kennungSchreiben, KEINE_PATISSERIE, KENNUNG_SPEICHER, PATISSERIE_SPEICHER, patisserieLesen, patisserieSchreiben,
  type PatisserieKennung, type PatisserieZeile,
} from "@/lib/patisserie";

type PatisserieWert = {
  /** true = Patisserie wird gezeigt. */
  zeigen: boolean;
  umschalten: () => void;
  kennung: PatisserieKennung;
  komponente: (id: string | null | undefined) => boolean;
  produkt: (id: string | null | undefined) => boolean;
  rezept: (id: string | null | undefined) => boolean;
  /** Nach dem Ändern eines Postens (Systemzuteilung) neu laden. */
  neuLaden: () => void;
};

const PatisserieKontext = createContext<PatisserieWert>({
  zeigen: true,
  umschalten: () => undefined,
  kennung: KEINE_PATISSERIE,
  komponente: () => false,
  produkt: () => false,
  rezept: () => false,
  neuLaden: () => undefined,
});

/** Patisserie ein- oder ausgeblendet, gilt auf allen Seiten (Wahl im Gerät). */
export const usePatisserie = () => useContext(PatisserieKontext);

function startWahl(): boolean {
  try {
    return patisserieLesen(window.localStorage.getItem(PATISSERIE_SPEICHER));
  } catch {
    return false;
  }
}

function startKennung(): PatisserieKennung {
  try {
    return kennungLesen(window.localStorage.getItem(KENNUNG_SPEICHER));
  } catch {
    return KEINE_PATISSERIE;
  }
}

/** Lädt einmal pro Besuch, welche Komponenten und Produkte zur Patisserie gehören (ändert sich selten). */
export function PatisserieRahmen({ children }: { children: ReactNode }) {
  // Beim statischen Vorrendern gibt es kein window: dann gilt «ausgeblendet» (startWahl fängt den Fehler).
  const [zeigen, setZeigen] = useState(startWahl);
  const [kennung, setKennung] = useState<PatisserieKennung>(startKennung);
  const neuLaden = useCallback(() => {
    const versuch = (rest: number) => {
      alleSeiten<PatisserieZeile>((von, bis) =>
        supabase.from("komponente").select("id, produkt_id, rezept_id, rezept(name)").eq("posten", "Patisserie").order("id").range(von, bis),
      ).then(
        (z) => {
          const k = kennungAus(z);
          setKennung(k);
          try {
            window.localStorage.setItem(KENNUNG_SPEICHER, kennungSchreiben(k));
          } catch {
            // Ohne Speicher wird sie beim nächsten Besuch neu geladen.
          }
        },
        // Ohne Kennung wären Desserts sichtbar: nochmals versuchen, bis dahin gilt die zuletzt gespeicherte.
        () => {
          if (rest > 0) setTimeout(() => versuch(rest - 1), 5000);
        },
      );
    };
    versuch(3);
  }, []);
  useEffect(neuLaden, [neuLaden]);
  const umschalten = useCallback(() => {
    setZeigen((alt) => {
      const neu = !alt;
      try {
        window.localStorage.setItem(PATISSERIE_SPEICHER, patisserieSchreiben(neu));
      } catch {
        // Ohne Speicher gilt die Wahl bis zum Neuladen.
      }
      return neu;
    });
  }, []);
  const wert = useMemo<PatisserieWert>(
    () => ({
      zeigen,
      umschalten,
      kennung,
      komponente: (id) => istPatisserieKomponente(kennung, id),
      produkt: (id) => istPatisserieProdukt(kennung, id),
      rezept: (id) => istPatisserieRezept(kennung, id),
      neuLaden,
    }),
    [zeigen, umschalten, kennung, neuLaden],
  );
  return <PatisserieKontext.Provider value={wert}>{children}</PatisserieKontext.Provider>;
}

/** Knopf in der Kopfzeile: nennt, was ein Klick bewirkt. */
export function PatisserieSchalter() {
  const { zeigen, umschalten } = usePatisserie();
  return (
    <Button variant={zeigen ? "secondary" : "dashed"} onClick={umschalten} ariaLabel={zeigen ? "Patisserie ausblenden, nur Küche zeigen" : "Patisserie einblenden"}>
      {zeigen ? "Patisserie ausblenden" : "Patisserie einblenden"}
    </Button>
  );
}

/** Zeile über einer Liste: wie viel ausgeblendet ist, mit Knopf zum Einblenden. Nichts, wenn nichts ausgeblendet ist. Im Druck nur mit imDruck (Packliste: das Blatt soll sagen, dass etwas fehlt). */
export function PatisserieHinweis({ anzahl, was, imDruck = false }: { anzahl: number; was?: [string, string]; imDruck?: boolean }) {
  const { umschalten } = usePatisserie();
  if (!anzahl) return null;
  return (
    <div className={imDruck ? "pl-list-row" : "pl-list-row pl-print-hide"} role="status">
      <span className="pl-muted">{hinweisText(anzahl, was)}</span>
      <span className="pl-print-hide"><Button variant="secondary" onClick={umschalten}>Einblenden</Button></span>
    </div>
  );
}
