"use client";

import { useCallback, useEffect, useState } from "react";
import { deckungText } from "@/lib/einplanen";
import { heuteZuerich } from "@/lib/kleinanlass";
import { supabase } from "@/lib/supabase";
import { teilSchluessel } from "@/lib/teilproduktion";

/**
 * Zeilen des Küchenpasses, die aus dem Lager oder durch geplante Lagerproduktion gedeckt sind (Funktion bedarf_zeilen):
 * Schlüssel wie bei den Teilmengen → kurzer Text. Zusatz zur Liste; ohne Antwort fehlt nur der Text.
 */
export function useDeckung(): { deckung: Map<string, string>; deckungLaden: () => void } {
  const [deckung, setDeckung] = useState<Map<string, string>>(new Map());
  const deckungLaden = useCallback(() => {
    void supabase
      .rpc("bedarf_zeilen", { p_heute: heuteZuerich(), p_nur_gedeckt: true })
      .not("deckung", "is", null)
      .then((r) => {
        if (r.error) return;
        const m = new Map<string, string>();
        for (const z of r.data ?? []) {
          const text = deckungText(z);
          if (text) m.set(teilSchluessel(z.anlass_id ? { art: "anlass", anlassId: z.anlass_id, anlass: "" } : { art: "welle", saisonId: z.saison_id, welle: z.welle_nr }, z.komponente_id), text);
        }
        setDeckung(m);
      });
  }, []);
  useEffect(deckungLaden, [deckungLaden]);
  return { deckung, deckungLaden };
}
