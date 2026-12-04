"use client";

import { useEffect, useState } from "react";
import { Notice } from "@/lib/planer";
import { supabase } from "@/lib/supabase";
import { druckWarnung, type DruckZustandZeile } from "@/lib/druck";

/**
 * Warnung, wenn der Druckdienst kein Lebenszeichen gibt oder Aufträge mit Fehler warten (Durchsicht 04.12.2026, U4).
 * Zeigt nichts, solange alles läuft. Fragt jede Minute neu und wenn die Seite wieder sichtbar wird.
 */
export function DruckZustand() {
  const [z, setZ] = useState<DruckZustandZeile | null>(null);
  useEffect(() => {
    let aktuell = true;
    const laden = () =>
      supabase.from("druck_zustand").select("*").maybeSingle().then((r) => {
        if (aktuell && !r.error) setZ(r.data);
      });
    void laden();
    const sichtbar = () => document.visibilityState === "visible" && void laden();
    document.addEventListener("visibilitychange", sichtbar);
    const takt = window.setInterval(sichtbar, 60_000);
    return () => {
      aktuell = false;
      document.removeEventListener("visibilitychange", sichtbar);
      window.clearInterval(takt);
    };
  }, []);
  const w = druckWarnung(z);
  if (!w) return null;
  return (
    <div className="pl-print-hide">
      <Notice role="status" title={w.titel}>{w.text}</Notice>
    </div>
  );
}
