"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

/** Aktive Köchinnen und Köche für «Wer zählt?». Ohne Netz bleibt die Liste leer; die Angabe ist freiwillig. */
export function useKoeche(): { id: string; name: string }[] {
  const [koeche, setKoeche] = useState<{ id: string; name: string }[]>([]);
  useEffect(() => {
    let gilt = true;
    supabase.from("koch").select("id, name").eq("aktiv", true).order("name").then(({ data }) => gilt && setKoeche(data ?? []));
    return () => {
      gilt = false;
    };
  }, []);
  return koeche;
}
