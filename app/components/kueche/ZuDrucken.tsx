"use client";

import { useCallback, useEffect, useState } from "react";
import { Button, Notice } from "@/lib/planer";
import { supabase } from "@/lib/supabase";
import { gedrucktText, zuDruckenSortiert, type ZuDruckenZeile } from "@/lib/druck";
import { fehlerText } from "@/lib/fehler";
import { formatDatum, formatZahl } from "@/lib/format";

const KURZ = 5;

/**
 * Liste «Zu drucken» auf «Heute» (Wunsch Dominik 23.12.2026): Etiketten von Kisten und Rollwagen drucken nicht von
 * selbst, sondern warten hier auf den Druckbefehl, einzeln oder alle zusammen. Steht nicht im Ausdruck der Tagesliste.
 * Lädt jede Minute neu und wenn die Seite wieder sichtbar wird, weil beim Packen laufend Kisten dazukommen.
 */
export function ZuDrucken({ aktiv, onMeldung }: { aktiv: boolean; onMeldung: (text: string, art: "ok" | "fehler") => void }) {
  const [liste, setListe] = useState<ZuDruckenZeile[]>([]);
  const [fehler, setFehler] = useState<string | null>(null);
  const [alle, setAlle] = useState(false);
  const [druckt, setDruckt] = useState(false);

  const laden = useCallback(
    () =>
      supabase.from("etikett_zu_drucken").select("*").then((r) => {
        if (r.error) return setFehler(fehlerText(r.error));
        setFehler(null);
        setListe(zuDruckenSortiert(r.data));
      }),
    [],
  );

  useEffect(() => {
    if (!aktiv) return;
    void laden();
    const sichtbar = () => document.visibilityState === "visible" && void laden();
    document.addEventListener("visibilitychange", sichtbar);
    const takt = window.setInterval(sichtbar, 60_000);
    return () => {
      document.removeEventListener("visibilitychange", sichtbar);
      window.clearInterval(takt);
    };
  }, [aktiv, laden]);

  async function drucken(zeilen: ZuDruckenZeile[]) {
    setDruckt(true);
    const r = await supabase.rpc("etiketten_drucken", { p_auftraege: zeilen.flatMap((z) => (z.druckauftrag_id ? [z.druckauftrag_id] : [])) });
    if (r.error) onMeldung(`Nicht gedruckt: ${fehlerText(r.error)}`, "fehler");
    else onMeldung(gedrucktText(r.data), "ok");
    await laden();
    setDruckt(false);
  }

  if (!aktiv) return null;
  if (fehler) return <div className="pl-print-hide"><Notice role="alert" title="Liste «Zu drucken» nicht geladen">{fehler}</Notice></div>;
  if (!liste.length) return null;
  const sicht = alle ? liste : liste.slice(0, KURZ);
  return (
    <section className="pl-print-hide" aria-label="Zu drucken">
      <h2 className="pl-section-title pl-section-title--warn">Zu drucken<span className="pl-section-title__zahl">{formatZahl(liste.length)} {liste.length === 1 ? "Etikett" : "Etiketten"}</span></h2>
      {sicht.map((z) => (
        <div key={z.druckauftrag_id} className="pl-list-row">
          <span className="pl-list-row__titel">
            {z.titel}
            {z.inhalt ? ` · ${z.inhalt}` : ""}
            <span className="pl-pass__lager">
              <span>{[z.anlass, z.service, z.datum ? formatDatum(z.datum) : null].filter(Boolean).join(" · ")}</span>
              <span className="pl-mono">{z.code}</span>
            </span>
          </span>
          <Button icon="print" disabled={druckt} ariaLabel={`Etikett ${z.titel}, ${z.anlass}, ${z.service} drucken`} onClick={() => void drucken([z])}>Drucken</Button>
        </div>
      ))}
      <div className="pl-actions">
        {liste.length > 1 ? (
          <Button variant="primary" icon="print" disabled={druckt} onClick={() => void drucken(liste)}>{druckt ? "Wird geschickt …" : `Alle ${formatZahl(liste.length)} drucken`}</Button>
        ) : null}
        {liste.length > KURZ ? <Button onClick={() => setAlle((a) => !a)}>{alle ? "Weniger zeigen" : `Alle ${formatZahl(liste.length)} zeigen`}</Button> : null}
      </div>
    </section>
  );
}
