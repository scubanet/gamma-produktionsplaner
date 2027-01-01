"use client";

import { useCallback, useEffect, useState } from "react";
import { Button, Checkbox, Dialog, Notice, Skeleton, TextField } from "@/lib/planer";
import { supabase } from "@/lib/supabase";
import { fehlerText } from "@/lib/fehler";
import type { EtikettGrundlage } from "@/lib/etikett";
import { formatMengeLesbar } from "@/lib/format";
import { heuteZuerich } from "@/lib/kleinanlass";
import {
  balkenBreite, erfassenArgumente, fertigVorschlag, teilMenge, teilZeile,
  type Teil, type TeilHerkunft, type TeilStand,
} from "@/lib/teilproduktion";

type Props = {
  herkunft: TeilHerkunft;
  komponenteId: string;
  komponente: string;
  /** Einheit der Zeile im Küchenpass; jede Teilmenge hat dieselbe. */
  einheit: string;
  /** Bedarf der Zeile, solange noch keine Teilmenge da ist (danach gilt der Stand der Datenbank). */
  bedarf: number | null;
  onClose: () => void;
  /** Nach Speichern oder Löschen: die Seite lädt den Stand neu. */
  onGeaendert: () => void;
  /** Etiketten für eine Teilmenge: die Seite schliesst diesen Dialog und öffnet den Etiketten-Dialog. */
  onEtiketten: (teil: Teil, grundlage: EtikettGrundlage) => void;
};

const wert = (e: unknown) => (e as { target: HTMLInputElement }).target.value;

/**
 * Teilmengen einer Zeile des Küchenpasses: was schon produziert ist, Rest, und eine neue Teilmenge erfassen.
 * «Damit fertig» hakt die Zeile gleich mit ab. Etiketten gibt es pro Teilmenge, auch bevor die Zeile fertig ist.
 */
export function TeilproduktionDialog({ herkunft, komponenteId, komponente, einheit, bedarf, onClose, onGeaendert, onEtiketten }: Props) {
  const [offen, setOffen] = useState(true);
  const heute = heuteZuerich();
  // undefined = lädt.
  const [teile, setTeile] = useState<Teil[] | undefined>(undefined);
  // Pro Teilmenge: Beutel schon etikettiert und Haltbarkeit (aus etikett_vorschlag_teil).
  const [beutel, setBeutel] = useState<Map<string, { beutel: number; haltbar_bis: string | null; haltbarkeit_tage: number | null }>>(new Map());
  const [stand, setStand] = useState<TeilStand | null>(null);
  const [menge, setMenge] = useState("");
  const [tag, setTag] = useState(heute);
  // null = noch nicht angetippt: dann gilt der Vorschlag aus Menge und Rest.
  const [fertig, setFertig] = useState<boolean | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [meldung, setMeldung] = useState<string | null>(null);
  const [speichert, setSpeichert] = useState(false);
  const [loeschen, setLoeschen] = useState<string | null>(null);

  /** Teilmengen, Stand und Beutel dieser Zeile aus der Datenbank holen (ohne den Zustand zu ändern). */
  const abfragen = useCallback(async () => {
    const t = supabase.from("teilproduktion").select("id, menge, einheit, produziert_am, erstellt_am, bemerkung").eq("komponente_id", komponenteId);
    const s = supabase.from("teilproduktion_stand").select("*").eq("komponente_id", komponenteId).eq("einheit", einheit);
    const v = supabase.from("etikett_vorschlag_teil").select("teilproduktion_id, beutel_vorhanden, haltbar_bis, haltbarkeit_tage").eq("komponente_id", komponenteId);
    return Promise.all(
      herkunft.art === "welle"
        ? [t.eq("saison_id", herkunft.saisonId).eq("welle_nr", herkunft.welle), s.eq("saison_id", herkunft.saisonId).eq("welle_nr", herkunft.welle), v.eq("saison_id", herkunft.saisonId).eq("welle_nr", herkunft.welle)]
        : [t.eq("anlass_id", herkunft.anlassId), s.eq("anlass_id", herkunft.anlassId), v.eq("anlass_id", herkunft.anlassId)],
    );
    // Der Dialog wird pro Zeile neu aufgebaut (key); Herkunft und Komponente ändern sich nicht, solange er offen ist.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const uebernehmen = useCallback(([rt, rs, rv]: Awaited<ReturnType<typeof abfragen>>) => {
    const f = rt.error ?? rs.error ?? rv.error;
    if (f) {
      setTeile([]);
      return setFehler(fehlerText(f));
    }
    setTeile(((rt.data ?? []) as Teil[]).sort((a, b) => a.produziert_am.localeCompare(b.produziert_am) || a.erstellt_am.localeCompare(b.erstellt_am)));
    setStand(((rs.data ?? []) as TeilStand[])[0] ?? null);
    type V = { teilproduktion_id: string | null; beutel_vorhanden: number | null; haltbar_bis: string | null; haltbarkeit_tage: number | null };
    setBeutel(
      new Map(
        ((rv.data ?? []) as V[]).flatMap((x) =>
          x.teilproduktion_id ? [[x.teilproduktion_id, { beutel: x.beutel_vorhanden ?? 0, haltbar_bis: x.haltbar_bis, haltbarkeit_tage: x.haltbarkeit_tage }] as const] : [],
        ),
      ),
    );
  }, []);

  const laden = useCallback(async () => uebernehmen(await abfragen()), [abfragen, uebernehmen]);

  useEffect(() => {
    // Erstes Laden beim Öffnen; der Zustand ändert sich erst mit der Antwort der Datenbank.
    abfragen().then(uebernehmen, (e: Error) => {
      setTeile([]);
      setFehler(fehlerText(e));
    });
  }, [abfragen, uebernehmen]);

  const m = teilMenge(menge);
  const rest = stand ? stand.rest : bedarf;
  const fertigWert = fertig ?? fertigVorschlag(rest, typeof m === "number" ? m : null);

  async function speichern() {
    if (typeof m !== "number") return setFehler(m.fehler);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tag)) return setFehler("Produktionsdatum fehlt.");
    if (tag > heute) return setFehler("Das Produktionsdatum liegt in der Zukunft.");
    setSpeichert(true);
    setFehler(null);
    const r = await supabase.rpc("teilproduktion_erfassen", erfassenArgumente(herkunft, komponenteId, m, einheit, tag, heute, fertigWert));
    setSpeichert(false);
    if (r.error) return setFehler(fehlerText(r.error));
    setMeldung(`${formatMengeLesbar(m, einheit)} gespeichert${fertigWert ? `, ${komponente} ist abgehakt` : ""}. Etiketten für diese Teilmenge unten in der Liste.`);
    setMenge("");
    setFertig(null);
    await laden();
    onGeaendert();
  }

  async function teilLoeschen(id: string) {
    setFehler(null);
    const r = await supabase.from("teilproduktion").delete().eq("id", id).select("id");
    setLoeschen(null);
    if (r.error) return setFehler(fehlerText(r.error));
    if (!r.data?.length) return setFehler("Nicht gelöscht: keine Berechtigung oder schon weg.");
    setMeldung("Teilmenge gelöscht.");
    await laden();
    onGeaendert();
  }

  return (
    <Dialog
      open={offen}
      id="teilproduktion"
      title={`Teilmengen: ${komponente}`}
      meta={`${herkunft.art === "welle" ? `Welle ${herkunft.welle}` : herkunft.anlass} · Bedarf ${formatMengeLesbar(stand?.bedarf ?? bedarf, einheit)}`}
      onClose={onClose}
      onCancel={(e) => speichert && e.preventDefault()}
      actions={
        <>
          <Button onClick={() => setOffen(false)} disabled={speichert}>Schliessen</Button>
          <Button variant="primary" onClick={speichern} disabled={speichert || teile === undefined || !menge.trim()}>
            {speichert ? "Wird gespeichert …" : "Teilmenge speichern"}
          </Button>
        </>
      }
    >
      {fehler ? <Notice role="alert" title="Nicht gespeichert">{fehler}</Notice> : null}
      {meldung ? <Notice role="status" tone="ok" title="Gespeichert">{meldung}</Notice> : null}

      {teile === undefined ? (
        <Skeleton variant="zeile" label="Teilmengen werden geladen" />
      ) : (
        <>
          <div>
            <div className="pl-list-row">
              <span className="pl-lead">{stand?.stand_text ?? `Noch nichts produziert, Bedarf ${formatMengeLesbar(bedarf, einheit)}`}</span>
            </div>
            <span className="pl-progress" role="progressbar" aria-label={`${komponente} produziert`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={balkenBreite(stand ?? undefined)}>
              <span className="pl-progress__bar" style={{ width: `${balkenBreite(stand ?? undefined)}%` }} />
            </span>
            {stand?.herleitung ? <p className="pl-small">Herleitung: {stand.herleitung}</p> : null}
          </div>

          {teile.length ? (
            <section>
              <h2 className="pl-section-title">Erfasste Teilmengen</h2>
              {teile.map((t) => {
                const v = beutel.get(t.id);
                const n = v?.beutel ?? 0;
                return (
                  <div key={t.id} className="pl-list-row">
                    <span className="pl-list-row__titel">{teilZeile(t, n)}</span>
                    <span className="pl-actions">
                      <Button onClick={() => onEtiketten(t, { produziert_am: t.produziert_am, haltbar_bis: v?.haltbar_bis ?? null, haltbarkeit_tage: v?.haltbarkeit_tage ?? null })} ariaLabel={`Etiketten für die Teilmenge vom ${t.produziert_am}`}>Etiketten</Button>
                      {n === 0 ? (
                        loeschen === t.id ? (
                          <Button variant="primary" onClick={() => teilLoeschen(t.id)}>Wirklich löschen</Button>
                        ) : (
                          <Button onClick={() => setLoeschen(t.id)} ariaLabel={`Teilmenge vom ${t.produziert_am} löschen`}>Löschen</Button>
                        )
                      ) : null}
                    </span>
                  </div>
                );
              })}
              <p className="pl-small">Löschen geht nur, solange es für die Teilmenge keine Etiketten gibt.</p>
            </section>
          ) : null}

          <section>
            <h2 className="pl-section-title">Neue Teilmenge</h2>
            <div className="pl-grid-2">
              <TextField id="teil-menge" label={`Produziert in ${einheit}`} numeric value={menge} onChange={(e) => setMenge(wert(e))} required />
              <TextField id="teil-tag" type="date" label="Produziert am" value={tag} onChange={(e) => setTag(wert(e))} hint="heute, oder ein früherer Tag" />
            </div>
            <Checkbox
              label={`Damit ist ${komponente} fertig (Zeile abhaken)`}
              checked={fertigWert}
              onChange={(e) => setFertig((e as { target: HTMLInputElement }).target.checked)}
            />
            <p className="pl-small">Vorgeschlagen, sobald die Teilmenge den Rest deckt. Ohne Häkchen bleibt der Rest im Küchenpass offen.</p>
          </section>
        </>
      )}
    </Dialog>
  );
}
