"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Dialog, Notice, SegmentedControl, Skeleton, TextField } from "@/lib/planer";
import { StueckGewicht, umrechnen, useStueckGewicht } from "@/components/kueche/StueckGewicht";
import { ETIKETT_EINHEITEN } from "@/lib/etikett";
import { supabase } from "@/lib/supabase";
import { fehlerText } from "@/lib/fehler";
import { formatDatum, formatMengeLesbar } from "@/lib/format";
import { heuteZuerich } from "@/lib/kleinanlass";
import { eingeplantListe, lagerZeileEinplanen, vorschlagArgs, vorschlagMenge, type Eingeplant, type EinplanenVorschlag } from "@/lib/einplanen";
import { einheitLabel } from "@/lib/stueck";
import { doppeltHinweis, naechsterArbeitstag, schonEingeplant, terminZeile } from "@/lib/termin";
import type { TeilHerkunft } from "@/lib/teilproduktion";

type Props = {
  herkunft: TeilHerkunft;
  komponenteId: string;
  komponente: string;
  /** Einheit der Zeile; eine eingeplante Menge hat dieselbe. Ohne Einheit nur die ganze Zeile. */
  einheit: string | null;
  /** Menge der ganzen Zeile zum Anzeigen (z. B. «38.25 kg»), für Termine ohne eigene Menge (Wunsch Dominik 13.12.2026: nie «ganze Menge»). */
  zeileMenge?: string | null;
  /** Vorschlag für Tag, Menge und Bemerkung (z. B. aus der Vorausplanung). Die Menge gilt nur, wenn die Datenbank keine rechnen kann. */
  vorschlag?: { tag?: string; menge?: string; bemerkung?: string };
  /** Zusätzliche Zeile unter dem Titel, z. B. für welchen Bedarf. */
  hinweis?: string | null;
  onClose: () => void;
  /** Nach Einplanen oder Löschen: die Seite lädt neu. */
  onGeaendert?: () => void;
};

const wert = (e: unknown) => (e as { target: HTMLInputElement }).target.value;

/**
 * Produktion auf einen bestimmten Tag einplanen, immer ans Lager (Wunsch Dominik 23.12.2026): es entsteht eine
 * Lagerproduktion mit Menge, die an diesem Tag in «Heute» steht. Die Zeile, von der aus geplant wird, gibt nur die
 * vorgeschlagene Menge. Lässt sich die Menge nicht rechnen (keine Systemzuteilung, Menge fehlt, bewusst frisch), bleibt
 * es ein Termin auf die Zeile; sonst stünde sie auf «Heute» doppelt.
 */
export function EinplanenDialog({ herkunft, komponenteId, komponente, einheit, zeileMenge, vorschlag, hinweis, onClose, onGeaendert }: Props) {
  const alles = zeileMenge && zeileMenge !== "[Menge]" ? `alles (${zeileMenge})` : "alles";
  const [offen, setOffen] = useState(true);
  const heute = heuteZuerich();
  const [termine, setTermine] = useState<Eingeplant[] | undefined>(undefined);
  /** undefined = wird gerechnet, null = nicht rechenbar: Termin auf die Zeile statt Lagerproduktion. */
  const [rechnung, setRechnung] = useState<EinplanenVorschlag | null | undefined>(undefined);
  const [tag, setTag] = useState(() => vorschlag?.tag ?? naechsterArbeitstag(heute));
  const [menge, setMenge] = useState("");
  /** Von Hand getippte Menge: der Vorschlag überschreibt sie nicht mehr. */
  const [eigene, setEigene] = useState(false);
  /** Gewählte Einheit; null = die des Bedarfs (Wunsch Dominik 30.12.2026: auch in Stück planen). */
  const [gewaehlt, setGewaehlt] = useState<string | null>(null);
  const planEinheit = gewaehlt ?? rechnung?.einheit ?? "kg";
  const stueck = useStueckGewicht(rechnung ? komponenteId : "");
  const [bemerkung, setBemerkung] = useState(vorschlag?.bemerkung ?? "");
  const [ladefehler, setLadefehler] = useState<string | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [meldung, setMeldung] = useState<string | null>(null);
  const [speichert, setSpeichert] = useState(false);
  /** Warnung «schon eingeplant» steht; der nächste Klick speichert trotzdem. */
  const [doppelt, setDoppelt] = useState<string | null>(null);
  const [loeschen, setLoeschen] = useState<string | null>(null);
  // Sperre gegen Doppelklick: der State «speichert» kommt erst nach dem nächsten Rendern an.
  const laeuft = useRef(false);

  const abfragen = useCallback(async () => {
    const q = supabase.from("produktion_termin").select("id, tag, menge, einheit, bemerkung, erledigt_am").eq("komponente_id", komponenteId);
    const [t, l, v] = await Promise.all([
      herkunft.art === "welle" ? q.eq("saison_id", herkunft.saisonId).eq("welle_nr", herkunft.welle) : q.eq("anlass_id", herkunft.anlassId),
      supabase.from("lagerproduktion").select("id, tag, menge, einheit, bemerkung, erledigt_am").eq("komponente_id", komponenteId).is("erledigt_am", null),
      supabase.rpc("einplanen_vorschlag", vorschlagArgs(herkunft, komponenteId)),
    ]);
    const fehler = t.error ?? l.error ?? v.error;
    if (fehler) throw fehler;
    return { liste: eingeplantListe(t.data ?? [], l.data ?? []), rechnung: (v.data?.[0] as EinplanenVorschlag | undefined) ?? null };
    // Der Dialog wird pro Zeile neu aufgebaut (key).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const uebernehmen = useCallback((r: Awaited<ReturnType<typeof abfragen>>) => {
    setTermine(r.liste);
    setRechnung(r.rechnung);
  }, []);

  useEffect(() => {
    abfragen().then(
      (r) => {
        uebernehmen(r);
        if (!r.rechnung) setMenge(vorschlag?.menge ?? "");
      },
      // Ohne Stand wird nicht gespeichert: sonst liesse sich doppelt einplanen.
      (e) => setLadefehler(fehlerText(e)),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abfragen, uebernehmen]);

  // Vorschlag in der gewählten Einheit; ohne Gewicht pro Stück bleibt das Feld leer.
  const stueckG = stueck.gramm;
  useEffect(() => {
    if (!rechnung || eigene) return;
    let gilt = true;
    umrechnen(Number(rechnung.menge), rechnung.einheit, planEinheit, stueckG).then((m) => gilt && setMenge(m === null ? "" : vorschlagMenge({ menge: m })));
    return () => {
      gilt = false;
    };
  }, [rechnung, eigene, planEinheit, stueckG]);

  function einheitWaehlen(e: string) {
    if (e === planEinheit) return;
    // 12 kg sind nicht 12 Stück: beim Wechsel zu oder von Stück gilt wieder der Vorschlag.
    if (e === "Stk" || planEinheit === "Stk") setEigene(false);
    setGewaehlt(e);
    setFehler(null);
  }

  /** Nach dem Speichern oder Löschen: Liste und Vorschlag neu; ein Fehler hier heisst nicht «nicht gespeichert». */
  async function neuLaden() {
    try {
      const r = await abfragen();
      uebernehmen(r);
      return r;
    } catch (e) {
      setLadefehler(fehlerText(e));
      return null;
    }
  }

  async function einplanen() {
    if (rechnung === undefined || laeuft.current) return;
    const eingabe = { tag, menge, bemerkung };
    const lager = rechnung ? lagerZeileEinplanen(komponenteId, planEinheit, eingabe, heute) : null;
    const zeile = lager ?? terminZeile(herkunft, komponenteId, einheit, eingabe, heute);
    if ("fehler" in zeile) return setFehler(zeile.fehler);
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
    const gewichtFehler = lager && planEinheit === "Stk" ? await stueck.speichern() : null;
    if (gewichtFehler) {
      setSpeichert(false);
      laeuft.current = false;
      return setFehler(gewichtFehler);
    }
    const r =
      lager && !("fehler" in lager)
        ? await supabase.from("lagerproduktion").insert(lager).select("id")
        : await supabase.from("produktion_termin").insert(zeile).select("id");
    setSpeichert(false);
    if (r.error) {
      laeuft.current = false;
      return setFehler(fehlerText(r.error));
    }
    setMeldung(`${komponente} ist auf ${formatDatum(tag)} eingeplant${zeile.menge != null ? ` (${formatMengeLesbar(zeile.menge, zeile.einheit ?? "")}${lager ? " ans Lager" : ""})` : ""}.`);
    setDoppelt(null);
    setMenge("");
    setEigene(false);
    setBemerkung("");
    await neuLaden();
    laeuft.current = false;
    onGeaendert?.();
  }

  async function terminLoeschen(t: Eingeplant) {
    setFehler(null);
    const r = await supabase.from(t.art === "lager" ? "lagerproduktion" : "produktion_termin").delete().eq("id", t.id).select("id");
    setLoeschen(null);
    if (r.error) return setFehler(fehlerText(r.error));
    if (!r.data?.length) return setFehler("Nicht gelöscht: keine Berechtigung oder schon weg.");
    setDoppelt(null);
    setMeldung(t.art === "lager" ? "Lagerproduktion gelöscht." : "Termin gelöscht.");
    await neuLaden();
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
          <Button variant="primary" onClick={einplanen} disabled={speichert || rechnung === undefined}>
            {speichert ? "Wird gespeichert …" : doppelt ? "Trotzdem einplanen" : "Einplanen"}
          </Button>
        </>
      }
    >
      {hinweis ? <p className="pl-small">{hinweis}</p> : null}
      {ladefehler ? <Notice role="alert" title="Stand nicht geladen">{ladefehler} Bitte Dialog schliessen und nochmals öffnen.</Notice> : null}
      {fehler ? <Notice role="alert" title="Nicht gespeichert">{fehler}</Notice> : null}
      {doppelt ? <Notice role="alert" title="Schon eingeplant">{doppelt}</Notice> : null}
      {meldung ? <Notice role="status" tone="ok" title="Gespeichert">{meldung}</Notice> : null}

      {termine === undefined || rechnung === undefined ? (
        ladefehler ? null : <Skeleton variant="zeile" label="Menge wird gerechnet" />
      ) : (
        <>
          {termine.length ? (
            <section>
              <h2 className="pl-section-title">Eingeplant</h2>
              {termine.map((t) => (
                <div key={`${t.art}|${t.id}`} className="pl-list-row">
                  <span className="pl-list-row__titel">
                    {formatDatum(t.tag)} · {t.menge !== null ? formatMengeLesbar(t.menge, t.einheit ?? "") : alles}
                    {t.art === "lager" ? " · ans Lager" : ""}
                    {t.bemerkung ? ` · ${t.bemerkung}` : ""}
                    {t.erledigt_am ? " · erledigt" : ""}
                  </span>
                  {/* Erledigt mit Teilmenge bleibt (die Menge ist produziert); erledigt ohne Menge darf weg, das Häkchen der Zeile bleibt (z. B. doppelt eingeplant). */}
                  {!t.erledigt_am || t.menge === null ? (
                    <span className="pl-actions">
                      {loeschen === t.id ? (
                        <Button variant="primary" onClick={() => terminLoeschen(t)}>Wirklich löschen</Button>
                      ) : (
                        <Button onClick={() => setLoeschen(t.id)} ariaLabel={`${t.art === "lager" ? "Lagerproduktion" : "Termin"} vom ${formatDatum(t.tag)} löschen`}>Löschen</Button>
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
            <h2 className="pl-section-title">{rechnung ? "Ans Lager produzieren" : "Neuer Termin"}</h2>
            {rechnung ? (
              <div>
                <div className="pl-label">Einheit</div>
                <SegmentedControl label="Einheit der geplanten Menge" value={planEinheit} onChange={einheitWaehlen} options={ETIKETT_EINHEITEN} />
              </div>
            ) : null}
            <div className="pl-grid-2">
              <TextField id="termin-tag" type="date" label="Produzieren am" value={tag} onChange={(e) => setTag(wert(e))} required hint="Erscheint an diesem Tag in «Heute»" />
              <TextField
                id="termin-menge"
                label={rechnung ? `Menge in ${einheitLabel(planEinheit)}` : einheit ? `Menge in ${einheit}` : "Menge"}
                required={!!rechnung}
                numeric
                value={menge}
                onChange={(e) => {
                  setMenge(wert(e));
                  setEigene(true);
                }}
                hint={rechnung ? (rechnung.herleitung ?? undefined) : einheit ? `leer = ${alles}` : `ohne Einheit nur ${alles}`}
              />
            </div>
            {rechnung && planEinheit === "Stk" ? <StueckGewicht stand={stueck} menge={menge} bedarfInKg={rechnung.einheit !== "Stk"} /> : null}
            <TextField id="termin-bemerkung" label="Bemerkung" value={bemerkung} onChange={(e) => setBemerkung(wert(e))} placeholder="z. B. Nachproduktion" />
            <p className="pl-small">
              {rechnung
                ? "Produziert wird immer ans Lager, nicht direkt auf den Anlass. Der zeitlich erste Bedarf bekommt die Ware zuerst. Nach dem Abhaken in «Heute» gibt es die Etiketten im Küchenpass unter «Lager»."
                : "Für diese Zeile lässt sich keine Menge ans Lager rechnen (Systemzuteilung oder Menge fehlt, oder sie wird bewusst frisch produziert). Darum wird die Zeile selbst eingeplant. Abhaken in «Heute» erfasst die Menge als Teilmenge, ohne Menge hakt es die ganze Zeile ab."}
            </p>
          </section>
        </>
      )}
    </Dialog>
  );
}
