"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { Lagerort } from "@/lib/lagerort";

/**
 * Lagerorte (Kühlstellen der Temperaturkontrolle) in ihrer Reihenfolge, auch inaktive, damit ein zugeteilter Ort lesbar
 * bleibt. Solange geladen wird: null. Fehlt die Liste (z.B. ohne Netz), bleibt sie leer und «Kein Lagerort» wählbar.
 */
export function useLagerorte(): Lagerort[] | null {
  const [orte, setOrte] = useState<Lagerort[] | null>(null);
  useEffect(() => {
    let gilt = true;
    supabase
      .from("kuehlstelle")
      .select("id, name, art, aktiv, reihenfolge")
      .order("reihenfolge")
      .order("name")
      .then(({ data }) => {
        if (gilt) setOrte(data ?? []);
      });
    return () => {
      gilt = false;
    };
  }, []);
  return orte;
}
