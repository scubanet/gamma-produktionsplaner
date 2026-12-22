"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Dialog, Notice, Skeleton, TextField } from "@/lib/planer";
import { supabase } from "@/lib/supabase";
import { fehlerText } from "@/lib/fehler";
import { formatDatum, formatMengeLesbar } from "@/lib/format";
import { heuteZuerich } from "@/lib/kleinanlass";
import { doppeltHinweis, naechsterArbeitstag, schonEingeplant, terminZeile, type Termin } from "@/lib/termin";
import type { TeilHerkunft } from "@/lib/teilproduktion";

type Props = {
  herkunft: TeilHerkunft;
  komponenteId: string;
  komponente: string;
  /** Einheit der Zeile; eine eingeplante Menge hat dieselbe. Ohne Einheit nur die ganze Zeile. */
  einheit: string | null;
  /** Menge der ganzen Zeile zum Anzeigen (z. B. «38.25 kg»), für Termine ohne eigene Menge (Wunsch Dominik 13.12.2026: nie «ganze Menge»). */
  zeileMenge?: string | null;
  /** Vorschlag für Tag, Menge und Bemerkung (z. B. aus der Vorausplanung); ohne: nächster Werktag, Menge leer. */
  vorschlag?: { tag?: string; menge?: string; bemerkung?: string };
  /** Zusätzliche Zeile unter dem Titel, z. B. für welchen Bedarf. */
  hinweis?: string | null;
  onClose: () => void;
  /** Nach Einplanen oder Löschen: die Seite lädt neu. */
  onGeaendert?: () => void;
};

const wert = (e: unknown) => (e as { target: HTMLInputElement }).target.value;

/**
 * Produktion einer Zeile auf einen bestimmten Tag einplanen (z. B. nachproduzieren), optional mit Menge.
 * Der Termin erscheint an diesem Tag in «Heute»; abhaken erfasst die Menge als Teilmenge.
 */
export function EinplanenDialog({ herkunft, komponenteId, komponente, einheit, zeileMenge, vorschlag, hinweis, onClose, onGeaendert }: Props) {
  const alles = zeileMenge && zeileMenge !== "[Menge]" ? `alles (${zeileMenge})` : "alles";
  const [offen, setOffen] = useState(true);
  const heute = heuteZuerich();
  const [termine, setTermine] = useState<Termin[] | undefined>(undefined);
  const [tag, setTag] = useState(() => vorschlag?.tag ?? naechsterArbeitstag(heute));
  const [menge, setMenge] = useState(vorschlag?.menge ?? "");
  const [bemerkung, setBemerkung] = useState(vorschlag?.bemerkung ?? "");
  const [fehler, setFehler] = useState<string | null>(null);
  const [meldung, setMeldung] = useState<string | null>(null);
  const [speichert, setSpeichert] = useState(false);
  /** Warnung «schon eingeplant» steht; der nächste Klick speichert trotzdem. */
  const [doppelt, setDoppelt] = useState<string | null>(null);
  const [loeschen, setLoeschen] = useState<string | null>(null);
  // Sperre gegen Doppelklick: der State «speichert» kommt erst nach dem nächsten Rendern an.
  const laeuft = useRef(false);

  const abfragen = useCallback(() => {
    const q = supabase.from("produktion_termin").select("*").eq("komponente_id", komponenteId).order("tag");
    return herkunft.art === "welle" ? q.eq("saison_id", herkunft.saisonId).eq("welle_nr", herkunft.welle) : q.eq("anlass_id", herkunft.anlassId);
    // Der Dialog wird pro Zeile neu aufgebaut (key).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const uebernehmen = useCallback((r: Awaited<ReturnType<typeof abfragen>>) => {
    if (r.error) {
      setTermine([]);
      return setFehler(fehlerText(r.error));
    }
    setTermine(r.data);
  }, []);

  useEffect(() => {
    abfragen().then(uebernehmen, (e: Error) => {
      setTermine([]);
      setFehler(fehlerText(e));
    });
  }, [abfragen, uebernehmen]);

  async function einplanen() {
    const zeile = terminZeile(herkunft, komponenteId, einheit, { tag, menge, bemerkung }, heute);
    if ("fehler" in zeile) return setFehler(zeile.fehler);
    if (laeuft.current) return;
    if (schonEingeplant(termine ?? [], zeile)) return setFehler(`Für ${formatDatum(tag)} ist das schon eingeplant${zeile.menge != null ? " (gleiche Menge)" : ""}.`);
    const warnung = doppeltHinweis(termine ?? [], alles);
    if (warnung && !doppelt) {
      setFehler(null);
      setMeldung(null);
      return setDoppelt(warnung);
    }
    laeuft.current = true;
    setSpeichert(true);
    setFehler(null);
    const r = await supabase.from("produktion_termin").insert(zeile).select("id");
    setSpeichert(false);
    if (r.error) {
      laeuft.current = false;
      return setFehler(fehlerText(r.error));
    }
    setMeldung(`${komponente} ist auf ${formatDatum(tag)} eingeplant${zeile.menge !== null ? ` (${formatMengeLesbar(zeile.menge ?? null, einheit ?? "")})` : ""}.`);
    setDoppelt(null);
    setMenge("");
    setBemerkung("");
    uebernehmen(await abfragen());
    laeuft.current = false;
    onGeaendert?.();
  }

  async function terminLoeschen(id: string) {
    setFehler(null);
    const r = await supabase.from("produktion_termin").delete().eq("id", id).select("id");
    setLoeschen(null);
    if (r.error) return setFehler(fehlerText(r.error));
    if (!r.data?.length) return setFehler("Nicht gelöscht: keine Berechtigung oder schon weg.");
    setDoppelt(null);
    setMeldung("Termin gelöscht.");
    uebernehmen(await abfragen());
    onGeaendert?.();
  }

  return (
    <Dialog
      open={offen}
      id="einplanen"
      title={`Einplanen: ${komponente}`}
      meta={herkunft.art === "welle" ? `Welle ${herkunft.welle}` : herkunft.anlass}
      onClose={onClose}
      onCancel={(e) => speichert && e.preventDefault()}
      actions={
        <>
          <Button onClick={() => setOffen(false)} disabled={speichert}>Schliessen</Button>
          <Button variant="primary" onClick={einplanen} disabled={speichert || termine === undefined}>
            {speichert ? "Wird gespeichert …" : doppelt ? "Trotzdem einplanen" : "Einplanen"}
          </Button>
        </>
      }
    >
      {hinweis ? <p className="pl-small">{hinweis}</p> : null}
      {fehler ? <Notice role="alert" title="Nicht gespeichert">{fehler}</Notice> : null}
      {doppelt ? <Notice role="alert" title="Schon eingeplant">{doppelt}</Notice> : null}
      {meldung ? <Notice role="status" title="Gespeichert">{meldung}</Notice> : null}

      {termine === undefined ? (
        <Skeleton variant="zeile" label="Termine werden geladen" />
      ) : (
        <>
          {termine.length ? (
            <section>
              <h2 className="pl-section-title">Eingeplant</h2>
              {termine.map((t) => (
                <div key={t.id} className="pl-list-row">
                  <span className="pl-list-row__titel">
                    {formatDatum(t.tag)} · {t.menge !== null ? formatMengeLesbar(t.menge, t.einheit ?? "") : alles}
                    {t.bemerkung ? ` · ${t.bemerkung}` : ""}
                    {t.erledigt_am ? " · erledigt" : ""}
                  </span>
                  {/* Erledigt mit Teilmenge bleibt (die Menge ist produziert); erledigt ohne Menge darf weg, das Häkchen der Zeile bleibt (z. B. doppelt eingeplant). */}
                  {!t.erledigt_am || t.menge === null ? (
                    <span className="pl-actions">
                      {loeschen === t.id ? (
                        <Button variant="primary" onClick={() => terminLoeschen(t.id)}>Wirklich löschen</Button>
                      ) : (
                        <Button onClick={() => setLoeschen(t.id)} ariaLabel={`Termin vom ${formatDatum(t.tag)} löschen`}>Löschen</Button>
                      )}
                    </span>
                  ) : null}
                </div>
              ))}
              {termine.some((t) => t.erledigt_am && t.menge === null) ? (
                <p className="pl-small">Erledigte Termine ohne Menge lassen sich löschen, das Häkchen im Küchenpass bleibt.</p>
              ) : null}
            </section>
          ) : null}

          <section>
            <h2 className="pl-section-title">Neuer Termin</h2>
            <div className="pl-grid-2">
              <TextField id="termin-tag" type="date" label="Produzieren am" value={tag} onChange={(e) => setTag(wert(e))} required hint="Erscheint an diesem Tag in «Heute»" />
              <TextField
                id="termin-menge"
                label={einheit ? `Menge in ${einheit}` : "Menge"}
                numeric
                value={menge}
                onChange={(e) => setMenge(wert(e))}
                hint={einheit ? `leer = ${alles}` : `ohne Einheit nur ${alles}`}
              />
            </div>
            <TextField id="termin-bemerkung" label="Bemerkung" value={bemerkung} onChange={(e) => setBemerkung(wert(e))} placeholder="z. B. Nachproduktion" />
            <p className="pl-small">
              Abhaken in «Heute» erfasst die Menge als Teilmenge (Produktionstag = Tag des Abhakens, Charge und Etiketten wie gewohnt). Ohne Menge hakt es die ganze Zeile ab.
            </p>
          </section>
        </>
      )}
    </Dialog>
  );
}
