"use client";

import { useEffect, useState } from "react";
import { Notice } from "@/lib/planer";
import { usePatisserie } from "@/components/Patisserie";
import { merken, useGemerkt } from "@/lib/zwischenspeicher";
import { supabase } from "@/lib/supabase";
import { bezugText, istAbschluss, sortieren, zaehlen, zaehlText, ziel, type KontrollHinweis } from "@/lib/kontrolle";

/**
 * Kurzfassung der täglichen Kontrolle oben auf «Heute» (nur für den heutigen Tag, nicht im Druck): Anzahl Hinweise und
 * die roten mit Anlass, vergangene Anlässe mit nicht abgeschlossenen Kisten, dazu der Link auf die Seite Kontrolle. Lädt getrennt von der Tagesliste, damit «Heute» nicht
 * wartet; schlägt das Laden fehl, bleibt die Kurzfassung weg (die Seite Kontrolle zeigt den Fehler).
 */
export function KontrolleKurz({ aktiv }: { aktiv: boolean }) {
  const { zeigen } = usePatisserie();
  const [liste, setListe] = useState<KontrollHinweis[] | null>(null);

  const merkname = `heute.kontrolle|${zeigen}`;
  useGemerkt<KontrollHinweis[]>(aktiv ? merkname : null, (g) => setListe((alt) => alt ?? g));
  useEffect(() => {
    if (!aktiv) return;
    let ab = false;
    merken(
      merkname,
      Promise.resolve(zeigen ? supabase.from("kontrolle_heute").select("*") : supabase.from("kontrolle_heute_kueche").select("*")).then((r) => {
        if (r.error) throw r.error;
        return sortieren((r.data ?? []) as KontrollHinweis[]);
      }),
    ).then(
      (l) => !ab && setListe(l),
      () => undefined,
    );
    return () => {
      ab = true;
    };
  }, [aktiv, zeigen, merkname]);

  if (!aktiv || !liste?.length) return null;
  const rote = liste.filter((h) => h.farbe === "rot");
  return (
    <div className="pl-print-hide">
      <Notice
        role="status"
        tone={rote.length ? "critical" : "warn"}
        title={`Kontrolle: ${zaehlText(zaehlen(liste))}`}
        items={[
          ...rote.slice(0, 4).map((h) => (
            <span key={`${h.code}|${h.anlass_id}`}>
              <strong>{h.text}</strong> · {h.anlass}: {bezugText(h.bezuege)}
            </span>
          )),
          ...liste.filter(istAbschluss).slice(0, 3).map((h) => (
            <span key={`${h.code}|${h.anlass_id}`}>
              <strong>Noch abschliessen</strong> · {h.anlass}: {bezugText(h.bezuege)} · <a href={ziel(h)?.href}>Packliste öffnen</a>
            </span>
          )),
          <a key="seite" href="/produktion/kontrolle/">Kontrolle öffnen</a>,
        ]}
      >
        {rote.length ? "Rot heisst heute handeln." : "Nur gelbe Hinweise: prüfen, wenn Zeit ist."}
      </Notice>
    </div>
  );
}
