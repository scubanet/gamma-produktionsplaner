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
import { formatMengeLesbar, formatWellenMenge, formatZahl } from "@/lib/format";
import { aufgabenAus, schluessel, type ChecklisteZeile } from "@/lib/checkliste";
import { checklisteSpeichern } from "@/lib/checkliste-speichern";
import { KUERZEL_FEHLT, kuerzelLesen, kuerzelMerken } from "@/lib/kuerzel";
import { passHaltbar, passKonservierung, passWellen, passZeilen, passZuteilungHref, standText, type PassFilter } from "@/lib/kueche";
import { anlassHaltbar, artText, heuteZuerich, passAnlaesse, zuteilungFehlt, zuteilungHref, type AnlassZeile, type PassAnlass } from "@/lib/kleinanlass";
import { lagerHaltbar, lagerUnterzeile, type LagerZeile } from "@/lib/lagerproduktion";
import { balkenBreite, standNach, teilLabel, teilSchluessel, type Teil, type TeilHerkunft, type TeilStand } from "@/lib/teilproduktion";
import type { EtikettGrundlage } from "@/lib/etikett";
import { alleErledigt, alleHerkunft, alleNachKategorie, alleRezeptHref, alleSuchen, alleZeilen, wahlOptionen, type AlleZeile, type PassWahl } from "@/lib/kuechenpass-alle";
import { KuerzelFeld } from "@/components/KuerzelFeld";
import { EtikettenDialog, type EtikettHerkunft } from "@/components/kueche/EtikettenDialog";
import { TeilproduktionDialog } from "@/components/kueche/TeilproduktionDialog";
import { EinplanenDialog } from "@/components/kueche/EinplanenDialog";
import { useDeckung } from "@/components/kueche/useDeckung";
import { laden as saisonLaden, stammLaden, type Stamm } from "@/components/kueche/laden";
import { useStufe } from "@/components/Anmeldung";
import { darf, sichtbar } from "@/lib/stufe";

export type AlleDaten = {
  saison: { id: string; name: string; checkliste: Map<string, ChecklisteZeile> } | null;
  anlaesse: PassAnlass[];
  zeilen: AlleZeile[];
  teile: Map<string, TeilStand>;
};

const alleMerkname = (tag: string) => `kueche.alle|${tag}`;

async function alleLaden(heute: string): Promise<AlleDaten> {
  const [s, anlass, lager, teile] = await Promise.all([
    saisonLaden(),
    alleSeiten<AnlassZeile>((von, bis) => supabase.from("produktion_checkliste_anlass").select("*").order("produktion_am").order("anlass_id").order("komponente_id").range(von, bis)),
    alleSeiten<LagerZeile>((von, bis) => supabase.from("lagerproduktion_liste").select("*").order("tag").order("id").range(von, bis)),
    // Teilmengen sind Zusatz: fehlt die View, läuft der Pass ohne.
    alleSeiten<TeilStand>((von, bis) => supabase.from("teilproduktion_stand").select("*").order("komponente_id").range(von, bis)).catch(() => [] as TeilStand[]),
  ]);
  const ohneWelleIds = new Set((s?.checkliste ?? []).flatMap((c) => (c.welle_nr === 0 && c.komponente_id ? [c.komponente_id] : [])));
  const saisonZeilen = s ? passZeilen(passWellen(s.vorschlag), s.ohneWelle, ohneWelleIds) : [];
  const anlaesse = passAnlaesse(anlass, heute);
  return {
    saison: s ? { id: s.saisonId, name: s.saison, checkliste: new Map(s.checkliste.flatMap((c) => (c.komponente_id && c.welle_nr !== null ? [[schluessel(c.komponente_id, c.welle_nr), c] as const] : []))) } : null,
    anlaesse,
    zeilen: alleZeilen(saisonZeilen, aufgabenAus(s?.checkliste ?? []), anlaesse, lager),
    teile: standNach(teile),
  };
}

export type AlleLaden = {
  daten: AlleDaten | undefined;
  stamm: Stamm | null;
  fehler: string | null;
  stand0: Date | null;
  laedtNach: boolean;
  nachladen: (melden: boolean) => void;
};

/**
 * Daten für «Alle» und für den Filter oben. Lädt beim Öffnen; jede Minute und beim Zurückkehren nur, solange «Alle» gezeigt wird
 * (die einzelnen Ansichten laden selbst nach). Beim Zurückwechseln auf «Alle» frisch.
 */
export function useAlleDaten(aktiv: boolean): AlleLaden {
  const [daten, setDaten] = useState<AlleDaten | undefined>(undefined);
  const [stamm, setStamm] = useState<Stamm | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [stand0, setStand0] = useState<Date | null>(null);
  const [laedtNach, setLaedtNach] = useState(false);
  const laedt = useRef(false);
  const stammDa = useRef(false);

  const nachladen = useCallback((melden: boolean) => {
    if (laedt.current) return;
    laedt.current = true;
    setLaedtNach(true);
    if (!stammDa.current)
      merken("kueche.stamm", stammLaden()).then(
        (s) => {
          stammDa.current = true;
          setStamm(s);
        },
        () => undefined,
      );
    const tag = heuteZuerich();
    merken(alleMerkname(tag), alleLaden(tag))
      .then(
        (d) => {
          setDaten(d);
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

  useGemerkt<AlleDaten>(alleMerkname(heuteZuerich()), (g) => setDaten((alt) => alt ?? g));
  useGemerkt<Stamm>("kueche.stamm", (g) => setStamm((alt) => alt ?? g));

  const erstes = useRef(true);
  useEffect(() => {
    // Beim Öffnen immer laden (für die Zahlen im Filter); danach nur, wenn «Alle» wieder gezeigt wird.
    if (erstes.current || aktiv) nachladen(erstes.current);
    erstes.current = false;
    if (!aktiv) return;
    const sichtbar = () => document.visibilityState === "visible" && nachladen(false);
    document.addEventListener("visibilitychange", sichtbar);
    window.addEventListener("focus", sichtbar);
    const takt = window.setInterval(sichtbar, 60_000);
    return () => {
      document.removeEventListener("visibilitychange", sichtbar);
      window.removeEventListener("focus", sichtbar);
      window.clearInterval(takt);
    };
  }, [aktiv, nachladen]);

  return { daten, stamm, fehler, stand0, laedtNach, nachladen };
}

/** Filter oben im Küchenpass: Alle, Saison, jeder Kleinanlass, Lager. */
export function WahlFilter({ wahl, daten, onWahl }: { wahl: PassWahl; daten: AlleDaten | undefined; onWahl: (w: PassWahl) => void }) {
  const optionen = daten ? wahlOptionen(daten.saison?.name ?? null, daten.anlaesse, daten.zeilen, new Map()) : [{ value: "alle" as PassWahl, label: "Alle" }];
  // Eine Wahl aus der Adresse, die (noch) nicht in der Liste steht, bleibt wählbar.
  const liste = optionen.some((o) => o.value === wahl) ? optionen : [...optionen, { value: wahl, label: wahl === "saison" ? "Saison" : wahl === "lager" ? "Lager" : "Anlass" }];
  return <SegmentedControl label="Anlass" value={wahl} onChange={(v) => onWahl(v as PassWahl)} options={liste} />;
}

type Melde = { art: "ok" | "fehler"; text: string; z: AlleZeile; an: boolean };

function teilHerkunft(z: AlleZeile, saisonId: string | undefined): TeilHerkunft | null {
  if (z.quelle === "saison") return saisonId && z.z.nr > 0 ? { art: "welle", saisonId, welle: z.z.nr } : null;
  if (z.quelle === "anlass") return { art: "anlass", anlassId: z.anlassId, anlass: z.anlass };
  return null;
}

function etikettHerkunft(z: AlleZeile, saisonId: string | undefined): EtikettHerkunft | null {
  if (z.quelle === "lager") return z.z.id ? { art: "lager", lagerproduktionId: z.z.id, label: `Lagerproduktion · ${formatMengeLesbar(z.z.menge, z.z.einheit)}` } : null;
  return teilHerkunft(z, saisonId);
}

function einheitVon(z: AlleZeile): string | null {
  return z.quelle === "saison" ? z.z.einheit : z.quelle === "anlass" ? z.z.einheit_total : z.z.einheit;
}

function mengeText(z: AlleZeile): string {
  if (z.quelle === "saison") return formatWellenMenge(z.z.menge, z.z.mengeBekannt, z.z.einheit);
  if (z.quelle === "anlass") return z.z.menge === null ? `[Menge]${z.z.zeilen_ohne_menge ? ` (${z.z.zeilen_ohne_menge} ohne Menge)` : ""}` : formatMengeLesbar(z.z.menge, z.z.einheit_total);
  return formatMengeLesbar(z.z.menge, z.z.einheit);
}

/**
 * Küchenpass «Alle» (Wunsch Dominik 14.12.2026): Saison, Kleinanlässe und Lager in einer Liste nach Kategorie.
 * Jede Zeile zeigt, woher sie kommt. Abhaken, Etiketten, Teilmenge, Einplanen und Rezept wie in den einzelnen Ansichten.
 */
export function AllePass({ umschalter, l }: { umschalter: ReactNode; l: AlleLaden }) {
  const { daten, stamm, fehler, stand0, laedtNach, nachladen } = l;
  const heute = heuteZuerich();
  const stufe = useStufe();
  const planen = darf(stufe, "planen");
  const zuteilen = sichtbar(stufe, "/systemzuteilung");
  const [haken, setHaken] = useState<Map<string, string | null>>(new Map());
  const [filter, setFilter] = useState<PassFilter>("offen");
  const [suche, setSuche] = useState("");
  const [kuerzel, setKuerzel] = useState(() => (typeof window === "undefined" ? "" : kuerzelLesen(heuteZuerich())));
  const [melde, setMelde] = useState<Melde | null>(null);
  const [etiketten, setEtiketten] = useState<AlleZeile | null>(null);
  const [einplanen, setEinplanen] = useState<AlleZeile | null>(null);
  const { deckung, deckungLaden } = useDeckung();
  const [teilZeile, setTeilZeile] = useState<AlleZeile | null>(null);
  const [teilEtiketten, setTeilEtiketten] = useState<{ z: AlleZeile; teil: Teil; grundlage: EtikettGrundlage } | null>(null);
  const laeuft = useRef(new Set<string>());

  // Neuer Stand aus der Datenbank: Häkchen auf dem Gerät gelten nur noch für Zeilen, die gerade gespeichert werden.
  useEffect(() => {
    setHaken((jetzt) => new Map([...jetzt].filter(([k]) => laeuft.current.has(k))));
  }, [daten]);

  const pat = usePatisserie();
  const alleZeilen = useMemo(() => daten?.zeilen ?? [], [daten]);
  // Patisserie ausgeblendet (Knopf in der Kopfzeile): nur die Anzeige.
  const zeilen = useMemo(() => ohnePatisserie(alleZeilen, pat.zeigen, (z) => pat.komponente(z.komponenteId)), [alleZeilen, pat]);
  const saisonId = daten?.saison?.id;
  const saisonName = daten?.saison?.name ?? "[Saison]";
  const gruppen = useMemo(() => alleNachKategorie(alleSuchen(zeilen, haken, filter, suche, heute)), [zeilen, haken, filter, suche, heute]);
  const offen = zeilen.filter((z) => !alleErledigt(z, haken)).length;

  async function abhaken(z: AlleZeile, an: boolean) {
    // Saison und Lager halten fest, wer abgehakt hat (Kürzel); Kleinanlässe stempelt die Datenbank.
    if (an && !kuerzel && z.quelle !== "anlass") return setMelde({ art: "fehler", text: KUERZEL_FEHLT, z, an });
    setMelde(null);
    const jetzt = an ? new Date().toISOString() : null;
    laeuft.current.add(z.key);
    setHaken((m) => new Map(m).set(z.key, jetzt));
    let fehlerTxt: string | null = null;
    if (z.quelle === "saison") {
      if (!saisonId) fehlerTxt = "Saison nicht geladen";
      else {
        const r = await checklisteSpeichern(saisonId, z.komponenteId, [z.z.nr], { erledigt_am: jetzt, kuerzel: an ? kuerzel : null });
        if ("fehler" in r) fehlerTxt = r.fehler;
      }
    } else if (z.quelle === "anlass") {
      const r = await supabase.from("produktion_aufgabe_anlass").upsert({ anlass_id: z.anlassId, komponente_id: z.komponenteId, erledigt_am: jetzt }).select("anlass_id");
      if (r.error) fehlerTxt = fehlerText(r.error);
    } else {
      const r = await supabase.from("lagerproduktion").update({ erledigt_am: jetzt, kuerzel: an ? kuerzel : null }).eq("id", z.z.id ?? "").select("id");
      if (r.error || !r.data?.length) fehlerTxt = r.error ? fehlerText(r.error) : "keine Berechtigung";
    }
    laeuft.current.delete(z.key);
    if (fehlerTxt) {
      setHaken((m) => {
        const neu = new Map(m);
        neu.delete(z.key);
        return neu;
      });
      return setMelde({ art: "fehler", text: `${z.komponente} nicht gespeichert: ${fehlerTxt}`, z, an });
    }
    setMelde({ art: "ok", text: an ? `${z.komponente} erledigt.` : `${z.komponente} wieder offen.`, z, an });
    // «Haltbar bis» rechnet die Datenbank ab dem Tag des Abhakens: frisch holen.
    nachladen(false);
  }

  return (
    <>
      <header className="pl-head">
        <div>
          <div className="pl-crumb">Produktion Hünenberg · alle Anlässe</div>
          <h1 className="pl-h1">Küchenpass</h1>
          <div className="pl-sub">Saison, Kleinanlässe und Lager in einer Liste, nach Kategorie</div>
        </div>
      </header>

      {umschalter}
      <PatisserieHinweis anzahl={ausgeblendet(alleZeilen, pat.zeigen, (z) => pat.komponente(z.komponenteId))} />

      {fehler ? <Notice role="alert" title="Küchenpass nicht geladen">{fehler}</Notice> : null}
      {daten === undefined && !fehler ? <Skeleton variant="zeile" label="Küchenpass wird geladen" /> : null}

      {daten ? (
        <>
          <div className="pl-actions">
            <span className="pl-small">{formatZahl(offen)} offen · {standText(stand0)}; lädt jede Minute nach</span>
            <Button onClick={() => nachladen(true)}>{laedtNach ? "Wird geladen …" : "Aktualisieren"}</Button>
          </div>

          <div className="pl-filter__zeile">
            <KuerzelFeld id="alle-kuerzel" wert={kuerzel} onChange={(k) => { setKuerzel(k); kuerzelMerken(k, heuteZuerich()); }} />
            <TextField
              id="alle-suche"
              type="search"
              label="Produkt suchen"
              value={suche}
              onChange={(e) => setSuche((e as { target: HTMLInputElement }).target.value)}
              placeholder="Name, Kategorie oder Anlass"
              hint={suche.trim() ? "Sucht in allen Anlässen und im Lager. Zeigt offen und erledigt." : undefined}
            />
            <SegmentedControl
              label="Anzeigen"
              value={filter}
              onChange={(v) => setFilter(v as PassFilter)}
              options={[{ value: "offen", label: "Noch offen" }, { value: "erledigt", label: "Erledigt" }, { value: "alle", label: "Alle" }]}
            />
          </div>

          {gruppen.length ? (
            gruppen.map((g) => (
              <section key={g.kategorie}>
                <h2 className="pl-section-title">{g.kategorie}</h2>
                {g.zeilen.map((z) => {
                  const fertig = alleErledigt(z, haken);
                  const herkunft = alleHerkunft(z, saisonName);
                  const th = teilHerkunft(z, saisonId);
                  const teil = th ? daten.teile.get(teilSchluessel(th, z.komponenteId)) : undefined;
                  const einheit = einheitVon(z);
                  // Saison: Checkliste der Welle (Haltbarkeit, Etiketten). Haltbarkeit nur, wenn der Stand zum Häkchen passt.
                  const c = z.quelle === "saison" ? daten.saison?.checkliste.get(schluessel(z.komponenteId, z.z.nr)) : undefined;
                  let haltbar: string;
                  let lagerung: string;
                  let slug: string | undefined;
                  let etikettenMoeglich = false;
                  let zuteilenHref: string | null = null;
                  let teilMoeglich = false;
                  let art: string | null = null;
                  if (z.quelle === "saison") {
                    const zut = stamm?.zuteilung.get(z.komponenteId);
                    const passt = !c || c.haltbar_grundlage === undefined || (c.haltbar_grundlage === "produziert") === fertig;
                    haltbar = passt ? passHaltbar(c, z.z.haltbarBis) : "haltbar bis …";
                    lagerung = stamm ? passKonservierung(zut) : "…";
                    slug = zut?.rezept_id ? stamm?.slug.get(zut.rezept_id) : undefined;
                    etikettenMoeglich = fertig && !!c?.erledigt_am && c.haltbarkeit_tage != null && z.z.nr > 0;
                    zuteilenHref = z.z.nr === 0 || (c && c.haltbarkeit_tage == null) ? passZuteilungHref(z.komponenteId) : null;
                    teilMoeglich = z.z.nr > 0;
                  } else if (z.quelle === "anlass") {
                    const passt = (z.z.haltbar_grundlage === "produziert") === fertig;
                    haltbar = passt ? anlassHaltbar(z.z) : "haltbar bis …";
                    lagerung = stamm ? passKonservierung(stamm.zuteilung.get(z.komponenteId)) : "…";
                    slug = z.z.rezept_id ? stamm?.slug.get(z.z.rezept_id) : undefined;
                    etikettenMoeglich = fertig && !!z.z.erledigt_am;
                    zuteilenHref = zuteilungFehlt(z.z) ? zuteilungHref(z.komponenteId, z.anlassId, "kueche") : null;
                    teilMoeglich = z.z.art === "ok" || z.z.art === "offen";
                    art = artText(z.z.art);
                  } else {
                    haltbar = lagerHaltbar(z.z);
                    lagerung = z.kategorie;
                    slug = z.z.rezept_slug ?? undefined;
                    etikettenMoeglich = fertig && !!z.z.erledigt_am && !!z.z.produkt_id;
                  }
                  const gedeckt = th ? deckung.get(teilSchluessel(th, z.komponenteId)) : undefined;
                  return (
                    <div key={z.zeile} className={fertig ? "pl-pass pl-pass--erledigt" : "pl-pass"}>
                      <div className="pl-pass__haken">
                        <label className="pl-pass__kaestchen">
                          <input type="checkbox" checked={fertig} onChange={(e) => abhaken(z, e.target.checked)} aria-label={fertig ? `${z.komponente} (${herkunft.name}): zurücknehmen` : `${z.komponente} (${herkunft.name}): abhaken`} />
                        </label>
                        <span className="pl-pass__text">
                          <span className="pl-pass__name">{z.komponente}</span>
                          <span className="pl-pass__lager">
                            <span><LagerText text={lagerung} /></span>
                            <span title={z.quelle === "lager" ? (z.z.herleitung ?? undefined) : undefined}>{haltbar}</span>
                          </span>
                          <span>
                            <span className={z.quelle === "anlass" ? "pl-chip pl-chip--aktiv" : "pl-chip"}>{herkunft.name}</span>{" "}
                            <span className="pl-small">{herkunft.text}</span>
                          </span>
                          {art ? (
                            <span>
                              <StatusPill status={z.quelle === "anlass" && z.z.art === "offen" ? "warn" : "info"}>{art}</StatusPill>
                            </span>
                          ) : null}
                          {z.quelle === "lager" ? <span className="pl-small">{lagerUnterzeile(z.z, fertig)}</span> : null}
                          {z.quelle === "anlass" && z.z.zustaendig ? <span className="pl-small">{z.z.zustaendig}</span> : null}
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
                        <span className="pl-pass__menge">{mengeText(z)}</span>
                      </div>
                      {th && teilMoeglich && einheit && (!fertig || teil) ? (
                        <button type="button" className="pl-pass__rezept" onClick={() => setTeilZeile(z)} aria-label={`Teilmenge für ${z.komponente} erfassen`}>
                          {teil ? "Teilmengen" : "Teilmenge"}
                        </button>
                      ) : null}
                      {th && planen && teilMoeglich && !(z.quelle === "saison" && fertig) ? (
                        <button type="button" className="pl-pass__rezept" onClick={() => setEinplanen(z)} aria-label={`${z.komponente} auf einen Tag einplanen`}>Einplanen</button>
                      ) : null}
                      {etikettenMoeglich ? (
                        <button type="button" className="pl-pass__rezept" onClick={() => setEtiketten(z)} aria-label={`Etiketten für ${z.komponente}`}>Etiketten</button>
                      ) : null}
                      {zuteilen && zuteilenHref ? (
                        <a className="pl-pass__rezept" href={zuteilenHref} aria-label={`Systemzuteilung ${z.komponente} erfassen`}>Zuteilen</a>
                      ) : null}
                      {slug ? (
                        <a className="pl-pass__rezept" href={alleRezeptHref(slug)} aria-label={`Rezept ${z.komponente}`}>Rezept</a>
                      ) : null}
                    </div>
                  );
                })}
              </section>
            ))
          ) : (
            <p className="pl-muted" role="status">
              {suche.trim() ? `Kein Produkt «${suche.trim()}» im Küchenpass.` : filter === "offen" ? "Alles erledigt: nichts mehr offen." : filter === "erledigt" ? "Noch nichts abgehakt." : "Keine Komponenten."}
            </p>
          )}

          <p className="pl-small">
            Alles in einer Liste: Wellen der Saison, Kleinanlässe und Lagerproduktion. Oben nach Anlass filtern; dort gibt es auch den Fortschritt pro Anlass und «Ans Lager produzieren». Etiketten gibt es, sobald eine Zeile abgehakt ist und eine Haltbarkeit hat.
          </p>
        </>
      ) : null}

      {etiketten && etikettHerkunft(etiketten, saisonId) ? (
        <EtikettenDialog
          key={`etik|${etiketten.zeile}`}
          herkunft={etikettHerkunft(etiketten, saisonId)!}
          komponenteId={etiketten.komponenteId}
          komponente={etiketten.komponente}
          einheit={einheitVon(etiketten)}
          grundlage={(() => {
            if (etiketten.quelle === "saison") {
              const c = daten?.saison?.checkliste.get(schluessel(etiketten.komponenteId, etiketten.z.nr));
              return { produziert_am: c?.produziert_am ?? null, haltbar_bis: c?.haltbar_bis ?? null, haltbarkeit_tage: c?.haltbarkeit_tage ?? null };
            }
            return { produziert_am: etiketten.z.produziert_am, haltbar_bis: etiketten.z.haltbar_bis, haltbarkeit_tage: etiketten.z.haltbarkeit_tage };
          })()}
          onClose={() => setEtiketten(null)}
          onErstellt={() => nachladen(false)}
        />
      ) : null}

      {einplanen && teilHerkunft(einplanen, saisonId) ? (
        <EinplanenDialog
          key={`termin|${einplanen.zeile}`}
          herkunft={teilHerkunft(einplanen, saisonId)!}
          komponenteId={einplanen.komponenteId}
          komponente={einplanen.komponente}
          einheit={einheitVon(einplanen)}
          zeileMenge={mengeText(einplanen)}
          onClose={() => setEinplanen(null)}
          onGeaendert={deckungLaden}
        />
      ) : null}

      {teilZeile && teilHerkunft(teilZeile, saisonId) && einheitVon(teilZeile) ? (
        <TeilproduktionDialog
          key={`teil|${teilZeile.zeile}`}
          herkunft={teilHerkunft(teilZeile, saisonId)!}
          komponenteId={teilZeile.komponenteId}
          komponente={teilZeile.komponente}
          einheit={einheitVon(teilZeile)!}
          bedarf={teilZeile.z.menge}
          onClose={() => setTeilZeile(null)}
          onGeaendert={() => nachladen(false)}
          onEtiketten={(teil, grundlage) => {
            setTeilEtiketten({ z: teilZeile, teil, grundlage });
            setTeilZeile(null);
          }}
        />
      ) : null}

      {teilEtiketten && teilHerkunft(teilEtiketten.z, saisonId) ? (
        <EtikettenDialog
          key={`teil|${teilEtiketten.teil.id}`}
          herkunft={{ art: "teil", teilId: teilEtiketten.teil.id, label: teilLabel(teilHerkunft(teilEtiketten.z, saisonId)!, teilEtiketten.teil.produziert_am) }}
          komponenteId={teilEtiketten.z.komponenteId}
          komponente={teilEtiketten.z.komponente}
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
