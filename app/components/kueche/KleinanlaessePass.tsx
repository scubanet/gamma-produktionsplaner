"use client";

import { LagerText } from "@/components/LagerText";
import { PatisserieHinweis, usePatisserie } from "@/components/Patisserie";
import { ausgeblendet, ohnePatisserie } from "@/lib/patisserie";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Button, Meldezeile, Notice, SegmentedControl, Skeleton, StatusPill, TextField } from "@/lib/planer";
import { merken, useGemerkt } from "@/lib/zwischenspeicher";
import { supabase } from "@/lib/supabase";
import { alleSeiten } from "@/lib/seiten";
import { fehlerText } from "@/lib/fehler";
import { formatDatum, formatMengeLesbar, formatZahl } from "@/lib/format";
import { passKonservierung, standText, type PassFilter } from "@/lib/kueche";
import type { ZuteilungKurz } from "@/lib/produktionsliste";
import {
  anlassErledigt, anlassHaltbar, anlassNachKategorie, anlassRezeptHref, anlassSchluessel, anlassStand, anlassSuchen, anlassTreffer, anlassUnterzeile,
  artText, heuteZuerich, passAnlaesse, zuteilungFehlt, zuteilungHref, type AnlassKopf, type AnlassZeile,
} from "@/lib/kleinanlass";
import { EtikettenDialog } from "@/components/kueche/EtikettenDialog";
import { TeilproduktionDialog } from "@/components/kueche/TeilproduktionDialog";
import type { EtikettGrundlage } from "@/lib/etikett";
import { balkenBreite, standNach, teilLabel, teilSchluessel, type Teil, type TeilStand } from "@/lib/teilproduktion";
import { useStufe } from "@/components/Anmeldung";
import { darf, sichtbar } from "@/lib/stufe";
import { EinplanenDialog } from "@/components/kueche/EinplanenDialog";
import { useDeckung } from "@/components/kueche/useDeckung";

type Daten = { zeilen: AnlassZeile[]; koepfe: Map<string, AnlassKopf>; zuteilung: Map<string, ZuteilungKurz>; slug: Map<string, string>; teile: Map<string, TeilStand> };

async function laden(): Promise<Daten> {
  const zeilen = await alleSeiten<AnlassZeile>((von, bis) =>
    supabase.from("produktion_checkliste_anlass").select("*").order("produktion_am").order("anlass_id").order("komponente_id").range(von, bis),
  );
  const ids = [...new Set(zeilen.flatMap((z) => (z.anlass_id ? [z.anlass_id] : [])))];
  const kompIds = [...new Set(zeilen.flatMap((z) => (z.komponente_id ? [z.komponente_id] : [])))];
  const rezeptIds = [...new Set(zeilen.flatMap((z) => (z.rezept_id ? [z.rezept_id] : [])))];
  const [k, zu, r, t] = await Promise.all([
    ids.length ? supabase.from("anlass").select("id, ort, gaeste, bemerkung").in("id", ids) : Promise.resolve({ data: [], error: null }),
    kompIds.length
      ? supabase.from("komponente_zuteilung").select("id, produktion, lager_0_2, lager_tk, lager_trocken, rezept_id").in("id", kompIds)
      : Promise.resolve({ data: [], error: null }),
    rezeptIds.length ? supabase.from("rezept").select("id, slug").in("id", rezeptIds) : Promise.resolve({ data: [], error: null }),
    // Teilmengen (Migration 20261201170000). Fehlt die View noch, läuft der Pass ohne Teilmengen.
    ids.length ? supabase.from("teilproduktion_stand").select("*").in("anlass_id", ids) : Promise.resolve({ data: [], error: null }),
  ]);
  if (k.error) throw k.error;
  return {
    zeilen,
    koepfe: new Map(((k.data ?? []) as AnlassKopf[]).map((a) => [a.id, a])),
    // Lagerung und Rezept sind Zusatz: fehlen sie, läuft der Pass trotzdem.
    zuteilung: new Map(((zu.data ?? []) as ZuteilungKurz[]).flatMap((z) => (z.id ? [[z.id, z] as const] : []))),
    slug: new Map(((r.data ?? []) as { id: string; slug: string }[]).map((x) => [x.id, x.slug])),
    teile: standNach(t.error ? [] : ((t.data ?? []) as TeilStand[])),
  };
}

type Melde = { art: "ok" | "fehler"; text: string; z: AnlassZeile; an: boolean };

/**
 * Küchenpass «Kleinanlässe»: pro Anlass die Komponenten zum Abhaken und Etikettieren, kurz vor dem Anlass.
 * Häkchen speichert produktion_aufgabe_anlass; Zeitpunkt, Person und Produktionstag setzt die Datenbank.
 */
export function KleinanlaessePass({ umschalter, fest }: { umschalter: ReactNode; fest?: string | null }) {
  const [daten, setDaten] = useState<Daten | undefined>(undefined);
  // Systemzuteilung: Link nur, wo die Seite für diese Stufe offen ist.
  const stufe = useStufe();
  const zuteilen = sichtbar(stufe, "/systemzuteilung");
  const planen = darf(stufe, "planen");
  // Zeile, für die der Dialog «Einplanen» offen ist.
  const [einplanen, setEinplanen] = useState<AnlassZeile | null>(null);
  const { deckung, deckungLaden } = useDeckung();
  const [fehler, setFehler] = useState<string | null>(null);
  // Häkchen auf dem Gerät, bis der nächste Stand aus der Datenbank da ist (Wert: erledigt_am oder null).
  const [haken, setHaken] = useState<Map<string, string | null>>(new Map());
  const [filter, setFilter] = useState<PassFilter>("offen");
  const [suche, setSuche] = useState("");
  // Aus dem Leitstand: /kueche/?ansicht=anlaesse&anlass=<id> öffnet diesen Anlass.
  // Im Küchenpass wählt der Filter oben den Anlass (fest); dann gibt es hier keine eigene Auswahl.
  const [wahl, setWahl] = useState<string | null>(() => fest ?? (typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("anlass")));
  const [melde, setMelde] = useState<Melde | null>(null);
  const [etiketten, setEtiketten] = useState<AnlassZeile | null>(null);
  const [teilZeile, setTeilZeile] = useState<AnlassZeile | null>(null);
  const [teilEtiketten, setTeilEtiketten] = useState<{ z: AnlassZeile; teil: Teil; grundlage: EtikettGrundlage } | null>(null);
  const [stand0, setStand0] = useState<Date | null>(null);
  const [laedtNach, setLaedtNach] = useState(false);
  const laeuft = useRef(new Set<string>());
  const laedt = useRef(false);

  const nachladen = useCallback((melden: boolean) => {
    if (laedt.current) return;
    laedt.current = true;
    setLaedtNach(true);
    merken("kueche.anlaesse", laden())
      .then(
        (d) => {
          setDaten(d);
          // Zeilen, die gerade gespeichert werden, behalten ihr Häkchen auf dem Gerät.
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

  useGemerkt<Daten>("kueche.anlaesse", (g) => setDaten((alt) => alt ?? g));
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

  // Patisserie ausgeblendet (Knopf in der Kopfzeile): nur die Anzeige.
  const pat = usePatisserie();
  const ohnePat = useMemo(() => ohnePatisserie(daten?.zeilen ?? [], pat.zeigen, (z) => pat.komponente(z.komponente_id)), [daten, pat]);
  const anlaesse = useMemo(() => passAnlaesse(ohnePat, heuteZuerich()), [ohnePat]);
  const anlass = anlaesse.find((a) => a.anlassId === wahl) ?? anlaesse[0] ?? null;
  const kopf = anlass ? daten?.koepfe.get(anlass.anlassId) : undefined;
  const stand = anlass ? anlassStand(anlass, haken) : { erledigt: 0, total: 0 };
  const treffer = fest ? [] : anlassTreffer(anlaesse, suche, anlass?.anlassId ?? null);
  const gruppen = anlass ? anlassNachKategorie(anlassSuchen(anlass.zeilen, haken, filter, suche)) : [];

  async function abhaken(z: AnlassZeile, an: boolean) {
    if (!z.anlass_id || !z.komponente_id) return;
    setMelde(null);
    const k = anlassSchluessel(z.anlass_id, z.komponente_id);
    laeuft.current.add(k);
    setHaken((m) => new Map(m).set(k, an ? new Date().toISOString() : null));
    const r = await supabase
      .from("produktion_aufgabe_anlass")
      .upsert({ anlass_id: z.anlass_id, komponente_id: z.komponente_id, erledigt_am: an ? new Date().toISOString() : null })
      .select("anlass_id");
    laeuft.current.delete(k);
    if (r.error) {
      setHaken((m) => {
        const neu = new Map(m);
        neu.delete(k);
        return neu;
      });
      setMelde({ art: "fehler", text: `${z.komponente} nicht gespeichert: ${fehlerText(r.error)}`, z, an });
      return;
    }
    setMelde({ art: "ok", text: an ? `${z.komponente} erledigt.` : `${z.komponente} wieder offen.`, z, an });
    nachladen(false);
  }

  return (
    <>
      <header className="pl-head">
        <div>
          <div className="pl-crumb">Produktion Hünenberg · Kleinanlässe</div>
          <h1 className="pl-h1">{anlass ? anlass.name : "Kleinanlässe"}</h1>
          {anlass ? (
            <div className="pl-sub">
              {anlassUnterzeile(anlass, kopf)} · Produktion {anlass.produktionAm ? formatDatum(anlass.produktionAm) : "[Datum]"}
            </div>
          ) : null}
        </div>
      </header>

      {umschalter}
      <PatisserieHinweis anzahl={ausgeblendet((daten?.zeilen ?? []).filter((z) => z.anlass_id === anlass?.anlassId), pat.zeigen, (z) => pat.komponente(z.komponente_id))} />

      {fehler ? <Notice role="alert" title="Kleinanlässe nicht geladen">{fehler}</Notice> : null}
      {daten === undefined && !fehler ? <Skeleton variant="zeile" label="Kleinanlässe werden geladen" /> : null}
      {daten && !anlaesse.length ? (
        <Notice title="Keine Kleinanlässe">
          Ein Anlass erscheint hier, wenn er bestätigt ist und im Kopf des Anlasses «Produktion: pro Anlass (Kleinanlass)» gewählt ist.
        </Notice>
      ) : null}

      {anlass ? (
        <>
          {!fest && anlaesse.length > 1 ? (
            <SegmentedControl
              label="Anlass"
              value={anlass.anlassId}
              onChange={(v) => setWahl(v)}
              options={anlaesse.map((a) => ({ value: a.anlassId, label: `${a.name} · ${a.datum ? formatDatum(a.datum).slice(0, 6) : "[Datum]"}` }))}
            />
          ) : null}

          {anlass.servicesOhneDatum > 0 ? <Notice title="Service ohne Datum">Mindestens ein Service dieses Anlasses hat kein Datum; der Produktionstag rechnet nur mit den Services mit Datum.</Notice> : null}
          {kopf?.bemerkung ? (
            <Notice title="Bemerkung zum Anlass">
              <span style={{ whiteSpace: "pre-line" }}>{kopf.bemerkung}</span>
            </Notice>
          ) : null}

          <div className="pl-list-row">
            <span className="pl-lead pl-mono">{formatZahl(stand.erledigt)} / {formatZahl(stand.total)}</span>
            <span className="pl-progress" role="progressbar" aria-label={`${anlass.name} erledigt`} aria-valuemin={0} aria-valuemax={stand.total} aria-valuenow={stand.erledigt}>
              <span className="pl-progress__bar" style={{ width: `${stand.total ? (stand.erledigt / stand.total) * 100 : 0}%` }} />
            </span>
          </div>
          <div className="pl-actions">
            <span className="pl-small">{standText(stand0)}; lädt jede Minute nach</span>
            <Button onClick={() => nachladen(true)}>{laedtNach ? "Wird geladen …" : "Aktualisieren"}</Button>
          </div>

          <div className="pl-filter__zeile">
            <TextField
              id="anlass-suche"
              type="search"
              label="Produkt suchen"
              value={suche}
              onChange={(e) => setSuche((e as { target: HTMLInputElement }).target.value)}
              placeholder="Name oder Kategorie"
              hint={suche.trim() ? "Zeigt offen und erledigt." : undefined}
            />
            <SegmentedControl
              label="Anzeigen"
              value={filter}
              onChange={(v) => setFilter(v as PassFilter)}
              options={[{ value: "offen", label: "Noch offen" }, { value: "erledigt", label: "Erledigt" }, { value: "alle", label: "Alle" }]}
            />
          </div>

          {treffer.length ? (
            <div className="pl-actions">
              <span className="pl-small">Auch in:</span>
              {treffer.map((t) => (
                <Button key={t.anlassId} onClick={() => setWahl(t.anlassId)}>{`${t.name} (${formatZahl(t.treffer)})`}</Button>
              ))}
            </div>
          ) : null}

          {gruppen.length ? (
            gruppen.map((g) => (
              <section key={g.kategorie}>
                <h2 className="pl-section-title">{g.kategorie}</h2>
                {g.zeilen.map((z) => {
                  const fertig = anlassErledigt(z, haken);
                  const zuteilung = z.komponente_id ? daten?.zuteilung.get(z.komponente_id) : undefined;
                  const slug = z.rezept_id ? daten?.slug.get(z.rezept_id) : undefined;
                  const art = artText(z.art);
                  // Haltbarkeit nur, wenn der geladene Stand zum Häkchen passt (sonst wäre die Grundlage falsch).
                  const passt = (z.haltbar_grundlage === "produziert") === fertig;
                  const teil = z.anlass_id && z.komponente_id ? daten?.teile.get(teilSchluessel({ art: "anlass", anlassId: z.anlass_id, anlass: "" }, z.komponente_id)) : undefined;
                  const gedeckt = z.anlass_id && z.komponente_id ? deckung.get(teilSchluessel({ art: "anlass", anlassId: z.anlass_id, anlass: "" }, z.komponente_id)) : undefined;
                  return (
                    <div key={`${z.komponente_id}|${z.einheit_total}`} className={fertig ? "pl-pass pl-pass--erledigt" : "pl-pass"}>
                      <div className="pl-pass__haken">
                        <label className="pl-pass__kaestchen">
                          <input type="checkbox" checked={fertig} onChange={(e) => abhaken(z, e.target.checked)} aria-label={fertig ? `${z.komponente}: zurücknehmen` : `${z.komponente}: abhaken`} />
                        </label>
                        <span className="pl-pass__text">
                          <span className="pl-pass__name">{z.komponente}</span>
                          <span className="pl-pass__lager">
                            <span><LagerText text={passKonservierung(zuteilung)} /></span>
                            <span>{passt ? anlassHaltbar(z) : "haltbar bis …"}</span>
                          </span>
                          {art ? (
                            <span>
                              <StatusPill status={z.art === "offen" ? "warn" : "info"}>{art}</StatusPill>
                            </span>
                          ) : null}
                          {z.zustaendig ? <span className="pl-small">{z.zustaendig}</span> : null}
                          {gedeckt && !fertig ? <span className="pl-small">{gedeckt}</span> : null}
                          {teil ? (
                            <span className="pl-small" title={teil.herleitung ?? undefined}>
                              {teil.stand_text}
                              <span className="pl-progress" role="progressbar" aria-label={`${z.komponente} produziert`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={balkenBreite(teil)}>
                                <span className="pl-progress__bar" style={{ width: `${balkenBreite(teil)}%` }} />
                              </span>
                            </span>
                          ) : null}
                        </span>
                        <span className="pl-pass__menge">
                          {z.menge === null ? `[Menge]${z.zeilen_ohne_menge ? ` (${z.zeilen_ohne_menge} ohne Menge)` : ""}` : formatMengeLesbar(z.menge, z.einheit_total)}
                        </span>
                      </div>
                      {(!fertig || teil) && z.einheit_total && (z.art === "ok" || z.art === "offen") ? (
                        <button type="button" className="pl-pass__rezept" onClick={() => setTeilZeile(z)} aria-label={`Teilmenge für ${z.komponente} erfassen`}>
                          {teil ? "Teilmengen" : "Teilmenge"}
                        </button>
                      ) : null}
                      {planen && (z.art === "ok" || z.art === "offen") ? (
                        <button type="button" className="pl-pass__rezept" onClick={() => setEinplanen(z)} aria-label={`${z.komponente} auf einen Tag einplanen`}>Einplanen</button>
                      ) : null}
                      {fertig && z.erledigt_am ? (
                        <button type="button" className="pl-pass__rezept" onClick={() => setEtiketten(z)} aria-label={`Etiketten für ${z.komponente}`}>Etiketten</button>
                      ) : null}
                      {zuteilen && z.komponente_id && z.anlass_id && zuteilungFehlt(z) ? (
                        <a className="pl-pass__rezept" href={zuteilungHref(z.komponente_id, z.anlass_id, "kueche")} aria-label={`Systemzuteilung ${z.komponente} erfassen`}>Zuteilen</a>
                      ) : null}
                      {slug ? (
                        <a className="pl-pass__rezept" href={anlassRezeptHref(slug, anlass.anlassId)} aria-label={`Rezept ${z.komponente}`}>Rezept</a>
                      ) : null}
                    </div>
                  );
                })}
              </section>
            ))
          ) : (
            <p className="pl-muted" role="status">
              {suche.trim() ? `Kein Produkt «${suche.trim()}» bei ${anlass.name}.` : filter === "offen" ? `${anlass.name} ist fertig: alle ${formatZahl(stand.total)} Komponenten sind abgehakt.` : filter === "erledigt" ? "Noch nichts abgehakt." : "Keine Komponenten für diesen Anlass."}
            </p>
          )}

          <p className="pl-small">
            Menge aus dem Menü des Anlasses (Gäste × Menge pro Gast). Produktionstag = erster Service minus Vorlauf. «Haltbar bis» rechnet ab dem Tag des Abhakens, sonst ab dem Produktionstag. Kleinanlässe zählen nicht zu den Wellen der Saison.
          </p>
        </>
      ) : null}

      {etiketten && etiketten.anlass_id && etiketten.komponente_id ? (
        <EtikettenDialog
          key={anlassSchluessel(etiketten.anlass_id, etiketten.komponente_id)}
          herkunft={{ art: "anlass", anlassId: etiketten.anlass_id, anlass: etiketten.anlass ?? "[Anlass]" }}
          komponenteId={etiketten.komponente_id}
          komponente={etiketten.komponente ?? "[Komponente]"}
          einheit={etiketten.einheit_total}
          grundlage={{ produziert_am: etiketten.produziert_am, haltbar_bis: etiketten.haltbar_bis, haltbarkeit_tage: etiketten.haltbarkeit_tage }}
          onClose={() => setEtiketten(null)}
          onErstellt={() => nachladen(false)}
        />
      ) : null}

      {einplanen && einplanen.anlass_id && einplanen.komponente_id ? (
        <EinplanenDialog
          key={`termin|${anlassSchluessel(einplanen.anlass_id, einplanen.komponente_id)}`}
          herkunft={{ art: "anlass", anlassId: einplanen.anlass_id, anlass: einplanen.anlass ?? "[Anlass]" }}
          komponenteId={einplanen.komponente_id}
          komponente={einplanen.komponente ?? "[Komponente]"}
          einheit={einplanen.einheit_total}
          zeileMenge={formatMengeLesbar(einplanen.menge, einplanen.einheit_total)}
          onClose={() => setEinplanen(null)}
          onGeaendert={deckungLaden}
        />
      ) : null}

      {teilZeile && teilZeile.anlass_id && teilZeile.komponente_id && teilZeile.einheit_total ? (
        <TeilproduktionDialog
          key={`teil|${anlassSchluessel(teilZeile.anlass_id, teilZeile.komponente_id)}`}
          herkunft={{ art: "anlass", anlassId: teilZeile.anlass_id, anlass: teilZeile.anlass ?? "[Anlass]" }}
          komponenteId={teilZeile.komponente_id}
          komponente={teilZeile.komponente ?? "[Komponente]"}
          einheit={teilZeile.einheit_total}
          bedarf={teilZeile.menge}
          onClose={() => setTeilZeile(null)}
          onGeaendert={() => nachladen(false)}
          onEtiketten={(teil, grundlage) => {
            setTeilEtiketten({ z: teilZeile, teil, grundlage });
            setTeilZeile(null);
          }}
        />
      ) : null}

      {teilEtiketten && teilEtiketten.z.anlass_id && teilEtiketten.z.komponente_id ? (
        <EtikettenDialog
          key={`teil|${teilEtiketten.teil.id}`}
          herkunft={{
            art: "teil",
            teilId: teilEtiketten.teil.id,
            label: teilLabel({ art: "anlass", anlassId: teilEtiketten.z.anlass_id, anlass: teilEtiketten.z.anlass ?? "[Anlass]" }, teilEtiketten.teil.produziert_am),
          }}
          komponenteId={teilEtiketten.z.komponente_id}
          komponente={teilEtiketten.z.komponente ?? "[Komponente]"}
          einheit={teilEtiketten.teil.einheit}
          grundlage={teilEtiketten.grundlage}
          onClose={() => setTeilEtiketten(null)}
          onErstellt={() => nachladen(false)}
        />
      ) : null}

      <Meldezeile
        tone={melde?.art === "fehler" ? "fehler" : "status"}
        actionLabel={melde ? (melde.art === "fehler" ? "Nochmals versuchen" : "Rückgängig") : undefined}
        onAction={() => melde && abhaken(melde.z, melde.art === "fehler" ? melde.an : !melde.an)}
        onClose={() => setMelde(null)}
      >
        {melde?.text}
      </Meldezeile>
    </>
  );
}
