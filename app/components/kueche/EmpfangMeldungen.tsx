"use client";

import { useCallback, useEffect, useState } from "react";
import { Button, Notice } from "@/lib/planer";
import { supabase } from "@/lib/supabase";
import { fehlerText } from "@/lib/fehler";
import { formatDatum } from "@/lib/format";
import type { Database } from "@/lib/database.types";

type Zeile = Database["public"]["Views"]["empfang_offen"]["Row"];

/** Auf «Heute»: was beim Empfang gefehlt hat, bis jemand es erledigt. Lädt jede Minute neu, solange die Seite sichtbar ist. */
export function EmpfangMeldungen({ aktiv }: { aktiv: boolean }) {
  const [liste, setListe] = useState<Zeile[]>([]);
  const [fehler, setFehler] = useState<string | null>(null);

  const laden = useCallback(
    () =>
      supabase.from("empfang_offen").select("*").order("gemeldet_am").then((r) => {
        setFehler(r.error ? fehlerText(r.error) : null);
        if (r.data) setListe(r.data);
      }),
    [],
  );
  useEffect(() => {
    if (!aktiv) return;
    void laden();
    const takt = window.setInterval(() => document.visibilityState === "visible" && void laden(), 60_000);
    return () => window.clearInterval(takt);
  }, [aktiv, laden]);

  if (!aktiv || (!liste.length && !fehler)) return null;
  return (
    <section className="pl-print-hide" aria-label="Beim Empfang gemeldet">
      <h2 className="pl-section-title pl-section-title--critical">Beim Empfang fehlt{liste.length ? <span className="pl-section-title__zahl">{liste.length}</span> : null}</h2>
      {fehler ? <Notice role="alert" title="Meldungen vom Empfang">{fehler}</Notice> : null}
      {liste.map((z) => (
        <div key={z.id} className="pl-list-row">
          <span className="pl-list-row__titel">
            {`${z.was} · ${z.traeger}`}
            <span className="pl-pass__lager"><span>{z.inhalt}</span><span>{[z.ort, formatDatum(z.datum), z.gemeldet_von ? `gemeldet von ${z.gemeldet_von}` : null].filter(Boolean).join(" · ")}</span></span>
          </span>
          <Button ariaLabel={`Meldung ${z.was} erledigt`} onClick={() => void supabase.rpc("empfang_erledigt", { p_meldung: z.id! }).then((r) => (r.error ? setFehler(fehlerText(r.error)) : void laden()))}>Erledigt</Button>
        </div>
      ))}
    </section>
  );
}
