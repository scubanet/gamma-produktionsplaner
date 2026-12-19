"use client";

import { useState } from "react";
import { Button, Dialog, Notice } from "@/lib/planer";
import { supabase } from "@/lib/supabase";
import { fehlerText } from "@/lib/fehler";
import { personText, zuteilbar, type Mitarbeiter, type PersonTag } from "@/lib/tagesplan";
import type { TagesZeile } from "@/lib/tagesliste";

/**
 * Zeilen der Liste einer Person zuteilen: ein Tipp auf den Namen (am Handy einfacher als Ziehen).
 * Zuerst wer an dem Tag eingeteilt ist, mit zugeteilten Stunden; darunter die übrigen. «Niemand» nimmt die Zuteilung weg.
 */
export function ZuteilenDialog({ tag, titel, zeilen, aktuell, mitarbeiter, personen, onClose, onZugeteilt }: {
  tag: string;
  titel: string;
  zeilen: TagesZeile[];
  aktuell: string | null;
  mitarbeiter: Mitarbeiter[];
  personen: PersonTag[];
  onClose: () => void;
  onZugeteilt: (text: string) => void;
}) {
  const [offen, setOffen] = useState(true);
  const [fehler, setFehler] = useState<string | null>(null);
  const [speichert, setSpeichert] = useState(false);
  const { da, weitere } = zuteilbar(mitarbeiter, personen);
  const stand = new Map(personen.map((p) => [p.mitarbeiter_id, p]));

  async function setzen(m: Mitarbeiter | null) {
    setSpeichert(true);
    setFehler(null);
    const schluessel = zeilen.map((z) => z.schluessel);
    const r = m
      ? await supabase.from("tageszuteilung").upsert(schluessel.map((s) => ({ tag, schluessel: s, mitarbeiter_id: m.id }))).select("schluessel")
      : await supabase.from("tageszuteilung").delete().eq("tag", tag).in("schluessel", schluessel).select("schluessel");
    setSpeichert(false);
    if (r.error) return setFehler(fehlerText(r.error));
    if (m && !r.data?.length) return setFehler("Nicht gespeichert: Zuteilen dürfen nur Planer.");
    onZugeteilt(m ? `${titel}: ${m.name} zugeteilt.` : `${titel}: Zuteilung entfernt.`);
    setOffen(false);
  }

  const knopf = (m: Mitarbeiter) => {
    const p = stand.get(m.id);
    return (
      <div key={m.id} className="pl-list-row">
        <Button variant={aktuell === m.name ? "primary" : undefined} onClick={() => setzen(m)} disabled={speichert} ariaLabel={`${titel} an ${m.name}`}>
          {m.name}
        </Button>
        <span className="pl-small">
          {[m.posten, m.art === "freelancer" ? "Freelancer" : null, p ? personText(p) : null].filter(Boolean).join(" · ")}
        </span>
      </div>
    );
  };

  return (
    <Dialog
      open={offen}
      id="zuteilen"
      title={`Zuteilen: ${titel}`}
      meta={zeilen.length > 1 ? `${zeilen.length} Zeilen auf einmal` : (aktuell ? `Heute bei ${aktuell}` : "Noch niemandem zugeteilt")}
      onClose={onClose}
      onCancel={(e) => speichert && e.preventDefault()}
      actions={
        <>
          <Button onClick={() => setOffen(false)} disabled={speichert}>Abbrechen</Button>
          {aktuell ? <Button onClick={() => setzen(null)} disabled={speichert}>Niemand</Button> : null}
        </>
      }
    >
      {fehler ? <Notice role="alert" title="Nicht zugeteilt">{fehler}</Notice> : null}
      {!da.length && !weitere.length ? (
        <p className="pl-muted">Noch niemand in der Stammliste. Personen erfasst du unter <a href="/heute/besetzung/">Besetzung</a>.</p>
      ) : null}
      {da.map(knopf)}
      {weitere.length ? (
        <>
          <h3 className="pl-section-title">Nicht eingeteilt</h3>
          {weitere.map(knopf)}
        </>
      ) : null}
    </Dialog>
  );
}
