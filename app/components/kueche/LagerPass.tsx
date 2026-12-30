"use client";

import { PatisserieHinweis, usePatisserie } from "@/components/Patisserie";
import { ausgeblendet, ohnePatisserie } from "@/lib/patisserie";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Button, Dialog, Meldezeile, Notice, SegmentedControl, Skeleton, TextField } from "@/lib/planer";
import { merken, useGemerkt } from "@/lib/zwischenspeicher";
import { supabase } from "@/lib/supabase";
import { alleSeiten } from "@/lib/seiten";
import { fehlerText } from "@/lib/fehler";
import { formatMengeLesbar, formatZahl } from "@/lib/format";
import { standText, type PassFilter } from "@/lib/kueche";
import { heuteZuerich } from "@/lib/kleinanlass";
import { KUERZEL_FEHLT, kuerzelLesen, kuerzelMerken } from "@/lib/kuerzel";
import { KuerzelFeld } from "@/components/KuerzelFeld";
import { LagerDialog } from "@/components/kueche/LagerDialog";
import { EtikettenDialog } from "@/components/kueche/EtikettenDialog";
import { lagerErledigt, lagerHaltbar, lagerListe, lagerUnterzeile, type LagerZeile } from "@/lib/lagerproduktion";

type Melde = { art: "ok" | "fehler"; text: string; z: LagerZeile; an: boolean };

const wert = (e: unknown) => (e as { target: HTMLInputElement }).target.value;

async function laden(): Promise<LagerZeile[]> {
  return alleSeiten<LagerZeile>((von, bis) => supabase.from("lagerproduktion_liste").select("*").order("tag").order("id").range(von, bis));
}

/**
 * Küchenpass «Lager»: Produkte ans Lager produzieren, ohne Anlass (Wunsch Dominik 11.12.2026). Erfassen, abhaken, Etiketten.
 * Haltbarkeit und Beutel rechnet die Datenbank (lagerproduktion_liste); Zeitpunkt, Person und Produktionstag setzt der Stempel.
 */
export function LagerPass({ umschalter }: { umschalter: ReactNode }) {
  const heute = heuteZuerich();
  const [alleZeilen, setZeilen] = useState<LagerZeile[] | undefined>(undefined);
  // Patisserie ausgeblendet (Knopf in der Kopfzeile): nur die Anzeige.
  const pat = usePatisserie();
  const zeilen = useMemo(() => (alleZeilen ? ohnePatisserie(alleZeilen, pat.zeigen, (z) => pat.komponente(z.komponente_id)) : undefined), [alleZeilen, pat]);
  const [fehler, setFehler] = useState<string | null>(null);
  const [haken, setHaken] = useState<Map<string, string | null>>(new Map());
  const [filter, setFilter] = useState<PassFilter>("offen");
  const [suche, setSuche] = useState("");
  const [kuerzel, setKuerzel] = useState(() => (typeof window === "undefined" ? "" : kuerzelLesen(heuteZuerich())));
  const [melde, setMelde] = useState<Melde | null>(null);
  // Bestätigung nach dem Erfassen oder Löschen (ohne Rückgängig).
  const [hinweis, setHinweis] = useState<string | null>(null);
  const [neu, setNeu] = useState<{ zeile: LagerZeile | null } | null>(null);
  const [etiketten, setEtiketten] = useState<LagerZeile | null>(null);
  const [loeschen, setLoeschen] = useState<LagerZeile | null>(null);
  const [stand0, setStand0] = useState<Date | null>(null);
  const [laedtNach, setLaedtNach] = useState(false);
  const laeuft = useRef(new Set<string>());
  const laedt = useRef(false);

  const nachladen = useCallback((melden: boolean) => {
    if (laedt.current) return;
    laedt.current = true;
    setLaedtNach(true);
    merken("kueche.lager", laden())
      .then(
        (d) => {
          setZeilen(d);
          setHaken((jetzt) => new Map([...jetzt].filter(([k]) => laeuft.current.has(k))));
          setStand0(new Date());
          setFehler(null);
        },
        (e: Error) => melden && setFehler(fehlerText(e)),
      )
      .finally(() => {
        laedt.current = false;
        setLaedtNach(false);
      });
  }, []);

  useGemerkt<LagerZeile[]>("kueche.lager", (g) => setZeilen((alt) => alt ?? g));
  useEffect(() => {
    nachladen(true);
    const sichtbar = () => document.visibilityState === "visible" && nachladen(false);
    document.addEventListener("visibilitychange", sichtbar);
    window.addEventListener("focus", sichtbar);
    const takt = window.setInterval(sichtbar, 60_000);
    return () => {
      document.removeEventListener("visibilitychange", sichtbar);
      window.removeEventListener("focus", sichtbar);
      window.clearInterval(takt);
    };
  }, [nachladen]);

  const liste = useMemo(() => lagerListe(zeilen ?? [], haken, filter, suche, heute), [zeilen, haken, filter, suche, heute]);
  const offen = (zeilen ?? []).filter((z) => !lagerErledigt(z, haken)).length;

  async function abhaken(z: LagerZeile, an: boolean) {
    if (!z.id) return;
    if (an && !kuerzel) return setMelde({ art: "fehler", text: KUERZEL_FEHLT, z, an });
    setMelde(null);
    const id = z.id;
    laeuft.current.add(id);
    setHaken((m) => new Map(m).set(id, an ? new Date().toISOString() : null));
    const r = await supabase
      .from("lagerproduktion")
      .update({ erledigt_am: an ? new Date().toISOString() : null, kuerzel: an ? kuerzel : null })
      .eq("id", id)
      .select("id");
    laeuft.current.delete(id);
    if (r.error || !r.data?.length) {
      setHaken((m) => {
        const n = new Map(m);
        n.delete(id);
        return n;
      });
      return setMelde({ art: "fehler", text: `${z.komponente} nicht gespeichert: ${r.error ? fehlerText(r.error) : "keine Berechtigung"}`, z, an });
    }
    setMelde({ art: "ok", text: an ? `${z.komponente} erledigt. Etiketten jetzt mit «Etiketten».` : `${z.komponente} wieder offen.`, z, an });
    nachladen(false);
  }

  return (
    <>
      <header className="pl-head">
        <div>
          <div className="pl-crumb">Produktion Hünenberg · Lager</div>
          <h1 className="pl-h1">Ans Lager produzieren</h1>
          <div className="pl-sub">Ohne Anlass: produzieren, abhaken, Beutel etikettieren</div>
        </div>
        <div className="pl-actions">
          <Button variant="primary" icon="plus" onClick={() => setNeu({ zeile: null })}>Ans Lager produzieren</Button>
        </div>
      </header>

      {umschalter}
      <PatisserieHinweis anzahl={ausgeblendet(alleZeilen ?? [], pat.zeigen, (z) => pat.komponente(z.komponente_id))} />

      {fehler ? <Notice role="alert" title="Lagerproduktion nicht geladen">{fehler}</Notice> : null}
      {zeilen === undefined && !fehler ? <Skeleton variant="zeile" label="Lagerproduktion wird geladen" /> : null}

      {zeilen ? (
        <>
          <div className="pl-actions">
            <span className="pl-small">{formatZahl(offen)} offen · {standText(stand0)}; lädt jede Minute nach</span>
            <Button onClick={() => nachladen(true)}>{laedtNach ? "Wird geladen …" : "Aktualisieren"}</Button>
          </div>

          <div className="pl-filter__zeile">
            <KuerzelFeld id="lager-kuerzel" wert={kuerzel} onChange={(k) => { setKuerzel(k); kuerzelMerken(k, heuteZuerich()); }} />
            <TextField
              id="lager-suche"
              type="search"
              label="Produkt suchen"
              value={suche}
              onChange={(e) => setSuche(wert(e))}
              placeholder="Name, Kategorie oder Bemerkung"
              hint={suche.trim() ? "Zeigt offen und erledigt, auch ältere." : undefined}
            />
            <SegmentedControl
              label="Anzeigen"
              value={filter}
              onChange={(v) => setFilter(v as PassFilter)}
              options={[{ value: "offen", label: "Noch offen" }, { value: "erledigt", label: "Erledigt" }, { value: "alle", label: "Alle" }]}
            />
          </div>

          {liste.length ? (
            <section>
              {liste.map((z) => {
                const fertig = lagerErledigt(z, haken);
                return (
                  <div key={z.id} className={fertig ? "pl-pass pl-pass--erledigt" : "pl-pass"}>
                    <div className="pl-pass__haken">
                      <label className="pl-pass__kaestchen">
                        <input type="checkbox" checked={fertig} onChange={(e) => abhaken(z, e.target.checked)} aria-label={fertig ? `${z.komponente}: zurücknehmen` : `${z.komponente}: abhaken`} />
                      </label>
                      <span className="pl-pass__text">
                        <span className="pl-pass__name">{z.komponente}</span>
                        <span className="pl-pass__lager">
                          <span>{z.kategorie}</span>
                          <span title={z.herleitung ?? undefined}>{lagerHaltbar(z)}</span>
                        </span>
                        <span className="pl-small">{lagerUnterzeile(z, fertig)}</span>
                        {z.bemerkung ? <span className="pl-small">{z.bemerkung}</span> : null}
                      </span>
                      <span className="pl-pass__menge">{formatMengeLesbar(z.menge, z.einheit)}</span>
                    </div>
                    {fertig && z.erledigt_am && z.produkt_id ? (
                      <button type="button" className="pl-pass__rezept" onClick={() => setEtiketten(z)} aria-label={`Etiketten für ${z.komponente}`}>Etiketten</button>
                    ) : null}
                    {!fertig ? (
                      <button type="button" className="pl-pass__rezept" onClick={() => setNeu({ zeile: z })} aria-label={`${z.komponente} ändern`}>Ändern</button>
                    ) : null}
                    {!fertig && !z.beutel ? (
                      <button type="button" className="pl-pass__rezept" onClick={() => setLoeschen(z)} aria-label={`${z.komponente} löschen`}>Löschen</button>
                    ) : null}
                    {z.rezept_slug ? (
                      <a className="pl-pass__rezept" href={`/rezepte/?r=${encodeURIComponent(z.rezept_slug)}&von=kueche&ansicht=lager`} aria-label={`Rezept ${z.komponente}`}>Rezept</a>
                    ) : null}
                  </div>
                );
              })}
            </section>
          ) : (
            <p className="pl-muted" role="status">
              {suche.trim() ? `Keine Lagerproduktion «${suche.trim()}».` : filter === "offen" ? "Nichts offen. Neue Produktion mit «Ans Lager produzieren»." : filter === "erledigt" ? "In den letzten 14 Tagen nichts abgehakt." : "Noch keine Lagerproduktion."}
            </p>
          )}

          <p className="pl-small">
            Produziert wird immer ans Lager; «Einplanen» bei einer Welle oder einem Anlass legt die Menge hier an. Der zeitlich erste Bedarf bekommt die Ware zuerst. Eine Lagerproduktion steht auf «Heute» ab dem geplanten Tag und bleibt dort, bis sie abgehakt ist. «Haltbar bis» rechnet ab dem Tag des Abhakens, sonst ab dem geplanten Tag. Etiketten anlegen hakt automatisch ab.
          </p>
        </>
      ) : null}

      {neu ? (
        <LagerDialog
          key={neu.zeile?.id ?? "neu"}
          zeile={neu.zeile}
          tag={heute}
          onClose={() => setNeu(null)}
          onGespeichert={(text) => {
            setFilter("offen");
            nachladen(false);
            setMelde(null);
            setNeu(null);
            setHinweis(text);
          }}
        />
      ) : null}

      {loeschen ? (
        <LoeschenDialog
          zeile={loeschen}
          onClose={() => setLoeschen(null)}
          onGeloescht={(text) => {
            setLoeschen(null);
            setMelde(null);
            setHinweis(text);
            nachladen(false);
          }}
        />
      ) : null}

      {etiketten && etiketten.id && etiketten.komponente_id ? (
        <EtikettenDialog
          key={etiketten.id}
          herkunft={{ art: "lager", lagerproduktionId: etiketten.id, label: `Lagerproduktion · ${formatMengeLesbar(etiketten.menge, etiketten.einheit)}` }}
          komponenteId={etiketten.komponente_id}
          komponente={etiketten.komponente ?? "[Produkt]"}
          einheit={etiketten.einheit}
          grundlage={{ produziert_am: etiketten.produziert_am, haltbar_bis: etiketten.haltbar_bis, haltbarkeit_tage: etiketten.haltbarkeit_tage }}
          onClose={() => setEtiketten(null)}
          onErstellt={() => nachladen(false)}
        />
      ) : null}

      <Meldezeile
        tone={melde?.art === "fehler" ? "fehler" : "status"}
        actionLabel={melde ? (melde.art === "fehler" ? "Nochmals versuchen" : "Rückgängig") : undefined}
        onAction={() => melde && abhaken(melde.z, melde.art === "fehler" ? melde.an : !melde.an)}
        onClose={() => {
          setMelde(null);
          setHinweis(null);
        }}
      >
        {melde?.text ?? hinweis}
      </Meldezeile>
    </>
  );
}

/** Offene Lagerproduktion ohne Beutel löschen (Versehen). */
function LoeschenDialog({ zeile, onClose, onGeloescht }: { zeile: LagerZeile; onClose: () => void; onGeloescht: (text: string) => void }) {
  const [offen, setOffen] = useState(true);
  const [fehler, setFehler] = useState<string | null>(null);
  const [laeuft, setLaeuft] = useState(false);

  async function loeschen() {
    if (!zeile.id) return;
    setLaeuft(true);
    const r = await supabase.from("lagerproduktion").delete().eq("id", zeile.id).select("id");
    setLaeuft(false);
    if (r.error) return setFehler(fehlerText(r.error));
    if (!r.data?.length) return setFehler("Nicht gelöscht: schon abgehakt oder keine Berechtigung.");
    onGeloescht(`${zeile.komponente} gelöscht.`);
  }

  return (
    <Dialog
      open={offen}
      id="lagerproduktion-loeschen"
      title="Lagerproduktion löschen?"
      meta={`${zeile.komponente} · ${formatMengeLesbar(zeile.menge, zeile.einheit)}`}
      onClose={onClose}
      onCancel={(e) => laeuft && e.preventDefault()}
      actions={
        <>
          <Button onClick={() => setOffen(false)} disabled={laeuft}>Abbrechen</Button>
          <Button variant="primary" onClick={loeschen} disabled={laeuft}>{laeuft ? "Wird gelöscht …" : "Löschen"}</Button>
        </>
      }
    >
      {fehler ? <Notice role="alert" title="Nicht gelöscht">{fehler}</Notice> : null}
      <p>Die Zeile verschwindet aus dem Küchenpass und von «Heute». Es gibt noch keine Beutel dazu.</p>
    </Dialog>
  );
}
