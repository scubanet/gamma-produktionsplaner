"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Button, Meldezeile, Notice, SegmentedControl, Skeleton, TextField } from "@/lib/planer";
import { supabase } from "@/lib/supabase";
import { saisonAktuell } from "@/lib/saison";
import { alleSeiten } from "@/lib/seiten";
import { formatWellenMenge, formatZahl } from "@/lib/format";
import { aufgabenAus, schluessel, type Aufgabe, type ChecklisteZeile } from "@/lib/checkliste";
import { checklisteSpeichern } from "@/lib/checkliste-speichern";
import { KUERZEL_FEHLT, kuerzelLesen, kuerzelMerken } from "@/lib/kuerzel";
import { heuteZuerich } from "@/lib/kleinanlass";
import { KuerzelFeld } from "@/components/KuerzelFeld";
import { istErledigt, nachKategorie, passHaltbar, passKonservierung, passRezeptHref, passStand, passSuchen, passWelleText, passWellen, passZeilen, passZuteilungHref, standText, standUebernehmen, type OhneWelle, type PassFilter, type PassZeile } from "@/lib/kueche";
import type { Vorschlag } from "@/lib/wellen";
import type { ZuteilungKurz } from "@/lib/produktionsliste";
import { fehlerText } from "@/lib/fehler";
import { EtikettenDialog } from "@/components/kueche/EtikettenDialog";
import { KleinanlaessePass } from "@/components/kueche/KleinanlaessePass";
import { LagerPass } from "@/components/kueche/LagerPass";
import { TeilproduktionDialog } from "@/components/kueche/TeilproduktionDialog";
import { EinplanenDialog } from "@/components/kueche/EinplanenDialog";
import type { EtikettGrundlage } from "@/lib/etikett";
import { balkenBreite, standNach, teilLabel, teilSchluessel, type Teil, type TeilStand } from "@/lib/teilproduktion";
import { ansichtLesen, type PassAnsicht } from "@/lib/kleinanlass";
import { useStufe } from "@/components/Anmeldung";
import { darf, sichtbar } from "@/lib/stufe";

type Daten = { saisonId: string; saison: string; vorschlag: Vorschlag[]; checkliste: ChecklisteZeile[]; teile: TeilStand[]; ohneWelle: OhneWelle[] };

async function laden(): Promise<Daten | null> {
  // Aktuelle Saison nach der Regel der Datenbank (saison_aktuell): die des nächsten Anlasses.
  const id = await saisonAktuell();
  if (!id) return null;
  const u = await supabase.from("wellen_uebersicht").select("saison_id, saison").eq("saison_id", id).maybeSingle();
  if (u.error) throw u.error;
  if (!u.data?.saison_id) return null;
  const s = u.data.saison_id;
  const [vorschlag, checkliste, teile, ohneWelle] = await Promise.all([
    alleSeiten<Vorschlag>((von, bis) => supabase.from("wellen_vorschlag").select("*").eq("saison_id", s).order("produktion_am").order("komponente_id").range(von, bis)),
    alleSeiten<ChecklisteZeile>((von, bis) => supabase.from("produktion_checkliste").select("*").eq("saison_id", s).gte("welle_nr", 0).order("komponente_id").order("welle_nr").range(von, bis)),
    // Teilmengen (Migration 20261201170000). Fehlt die View noch, läuft der Pass ohne Teilmengen.
    supabase.from("teilproduktion_stand").select("*").eq("saison_id", s).then((r) => (r.error ? [] : (r.data ?? []))),
    // Name, Kategorie und Menge der Komponenten ohne Welle (Checkliste welle_nr 0) stehen nicht im Wellen-Vorschlag.
    alleSeiten<OhneWelle>((von, bis) => supabase.from("produktionsliste").select("komponente_id, komponente, kategorie, status, menge_total, einheit_total").eq("saison_id", s).order("komponente_id").order("einheit_total").range(von, bis)),
  ]);
  return { saisonId: s, saison: u.data.saison ?? "[Saison]", vorschlag, checkliste, teile, ohneWelle };
}

type Stamm = { zuteilung: Map<string, ZuteilungKurz>; slug: Map<string, string> };

/** Konservierung, Lagerart und Rezept je Komponente: ändert sich selten, darum nur einmal geladen (nicht jede Minute). */
async function stammLaden(): Promise<Stamm> {
  const [zuteilung, rezepte] = await Promise.all([
    alleSeiten<ZuteilungKurz>((von, bis) => supabase.from("komponente_zuteilung").select("id, produktion, lager_0_2, lager_tk, lager_trocken, rezept_id").order("id").range(von, bis)),
    alleSeiten<{ id: string; slug: string }>((von, bis) => supabase.from("rezept").select("id, slug").order("id").range(von, bis)),
  ]);
  return { zuteilung: new Map(zuteilung.flatMap((z) => (z.id ? [[z.id, z] as const] : []))), slug: new Map(rezepte.map((r) => [r.id, r.slug])) };
}

/** Meldung am unteren Rand: nach dem Abhaken mit «Rückgängig», nach einem Fehler mit «Nochmals versuchen». */
type Melde = { art: "ok" | "fehler"; text: string; z: PassZeile; an: boolean };
const MELDE_DAUER = 6000;

const ANSICHT_SPEICHER = "gamma.kuechenpass.ansicht";

/** Ansicht beim Öffnen: aus der Adresse (Rückweg von der Rezeptkarte), sonst wie zuletzt auf diesem Gerät, sonst die Saison. */
function ansichtStart(): PassAnsicht {
  if (typeof window === "undefined") return "saison";
  const p = new URLSearchParams(window.location.search);
  if (p.get("welle")) return "saison";
  if (p.get("ansicht")) return ansichtLesen(p.get("ansicht"));
  try {
    return ansichtLesen(window.localStorage.getItem(ANSICHT_SPEICHER));
  } catch {
    return "saison";
  }
}

/** Küchenpass: oben die Wahl «Saison» (Wellen), «Kleinanlässe» (Produktion pro Anlass) oder «Lager» (ohne Anlass). Die Wahl bleibt pro Gerät. */
export default function Kuechenpass() {
  // Wie die Wahl der Welle: direkt aus Adresse und Gerät (der geschützte Bereich rendert erst nach der Anmeldung im Browser).
  const [ansicht, setAnsicht] = useState<PassAnsicht>(ansichtStart);
  const umschalter = (
    <SegmentedControl
      label="Produktion"
      value={ansicht}
      onChange={(v) => {
        const a = ansichtLesen(v);
        setAnsicht(a);
        try {
          window.localStorage.setItem(ANSICHT_SPEICHER, a);
        } catch {
          // Ohne Speicher (privates Fenster) gilt die Wahl bis zum Neuladen.
        }
        window.history.replaceState(null, "", a === "saison" ? "/kueche/" : `/kueche/?ansicht=${a}`);
      }}
      options={[{ value: "saison", label: "Saison" }, { value: "anlaesse", label: "Kleinanlässe" }, { value: "lager", label: "Lager" }]}
    />
  );
  if (ansicht === "lager") return <LagerPass umschalter={umschalter} />;
  return ansicht === "anlaesse" ? <KleinanlaessePass umschalter={umschalter} /> : <KuechenpassSaison umschalter={umschalter} />;
}

function KuechenpassSaison({ umschalter }: { umschalter: ReactNode }) {
  const stufe = useStufe();
  const planen = darf(stufe, "planen");
  const zuteilen = sichtbar(stufe, "/systemzuteilung");
  const [daten, setDaten] = useState<Daten | null | undefined>(undefined);
  const [kuerzel, setKuerzel] = useState(() => (typeof window === "undefined" ? "" : kuerzelLesen(heuteZuerich())));
  const [fehler, setFehler] = useState<string | null>(null);
  const [aufgaben, setAufgaben] = useState<Map<string, Aufgabe>>(new Map());
  const [filter, setFilter] = useState<PassFilter>("offen");
  const [suche, setSuche] = useState("");
  const [melde, setMelde] = useState<Melde | null>(null);
  const meldeZeit = useRef<number | undefined>(undefined);
  const meldeJetzt = useRef<Melde | null>(null);
  const stammDa = useRef(false);
  const [stamm, setStamm] = useState<Stamm | null>(null);
  // Zeile, für die der Dialog «Etiketten» offen ist.
  const [etiketten, setEtiketten] = useState<PassZeile | null>(null);
  // Zeile, für die der Dialog «Teilmengen» offen ist, und die Teilmenge, für die Etiketten angelegt werden.
  const [teilZeile, setTeilZeile] = useState<PassZeile | null>(null);
  // Zeile, für die der Dialog «Einplanen» offen ist.
  const [einplanen, setEinplanen] = useState<PassZeile | null>(null);
  const [teilEtiketten, setTeilEtiketten] = useState<{ z: PassZeile; teil: Teil; grundlage: EtikettGrundlage } | null>(null);
  const [stand0, setStand0] = useState<Date | null>(null);
  const [laedtNach, setLaedtNach] = useState(false);
  // Zeilen, die gerade gespeichert werden (mit Laufnummer des jüngsten Speicherns): ihr Häkchen darf ein Nachladen nicht überschreiben.
  const lauf = useRef(new Map<string, number>());
  // Zeilen, die seit dem Start des laufenden Nachladens angefasst wurden: das Nachladen hat sie womöglich vor dem Speichern gelesen.
  const beruehrt = useRef(new Set<string>());
  const laedt = useRef(false);
  const nochmal = useRef(false);

  /** Stand aus der Datenbank holen: Häkchen von anderen Geräten und geänderte Mengen. Scrollposition und Wahl bleiben. */
  const nachladen = useCallback((melden: boolean, danach = false) => {
    if (laedt.current) {
      // Nach dem Speichern: läuft schon ein Nachladen, danach nochmals, denn es hat womöglich vorher gelesen.
      if (danach) nochmal.current = true;
      return;
    }
    laedt.current = true;
    setLaedtNach(true);
    // Zuteilung und Rezepte einmal holen; scheitert das, beim nächsten Nachladen nochmals. Der Pass selbst läuft auch ohne.
    if (!stammDa.current)
      stammLaden().then(
        (s) => {
          stammDa.current = true;
          setStamm(s);
        },
        () => undefined,
      );
    beruehrt.current = new Set(lauf.current.keys());
    laden()
      .then(
        (d) => {
          // Die Menge dieses Ladevorgangs festhalten: ein gleich folgendes Nachladen setzt beruehrt neu, bevor React rendert.
          const fest = beruehrt.current;
          setDaten(d);
          setAufgaben((jetzt) => standUebernehmen(aufgabenAus(d?.checkliste ?? []), jetzt, new Set([...lauf.current.keys(), ...fest])));
          setStand0(new Date());
          setFehler(null);
        },
        // Scheitert das stille Nachladen (z.B. kurz kein Netz), bleibt der letzte Stand mit seiner Uhrzeit stehen.
        (e: Error) => melden && setFehler(fehlerText(e)),
      )
      .finally(() => {
        laedt.current = false;
        setLaedtNach(false);
        if (nochmal.current) {
          nochmal.current = false;
          nachladenRef.current(false, true);
        }
      });
  }, []);
  const nachladenRef = useRef(nachladen);

  /** Eine Bestätigung verschwindet nach einigen Sekunden von selbst; ein Fehler bleibt, bis er geschlossen oder wiederholt wird. */
  const melden = useCallback((m: Melde | null) => {
    // Eine Bestätigung (auch die einer anderen Zeile) ersetzt keinen stehenden Fehler: sonst ginge «Nochmals versuchen» verloren.
    if (m?.art === "ok" && meldeJetzt.current?.art === "fehler") return;
    window.clearTimeout(meldeZeit.current);
    meldeJetzt.current = m;
    setMelde(m);
    if (m?.art === "ok")
      meldeZeit.current = window.setTimeout(() => {
        if (meldeJetzt.current !== m) return;
        meldeJetzt.current = null;
        setMelde(null);
      }, MELDE_DAUER);
  }, []);
  useEffect(() => () => window.clearTimeout(meldeZeit.current), []);

  useEffect(() => {
    nachladen(true);
    // Der Pass bleibt als App auf dem Home-Bildschirm über Stunden offen: nachladen, wenn er wieder sichtbar wird, und jede Minute.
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

  const wellen = useMemo(() => passWellen(daten?.vorschlag ?? []), [daten]);
  // Zeilen der Checkliste mit der Haltbarkeit ab Produktionsdatum, wie sie die Datenbank rechnet.
  const checkliste = useMemo(() => new Map((daten?.checkliste ?? []).flatMap((c) => (c.komponente_id && c.welle_nr !== null ? [[schluessel(c.komponente_id, c.welle_nr), c] as const] : []))), [daten]);
  const teilStand = useMemo(() => standNach(daten?.teile ?? []), [daten]);
  // Eine Liste der ganzen Saison nach Kategorie, die Welle steht in der Zeile (Entscheid Dominik 08.12.2026).
  // Dazu Komponenten ohne Welle (noch ohne Systemzuteilung oder nur vor Ort), damit auch sie abgehakt werden können.
  const ohneWelleIds = useMemo(() => new Set((daten?.checkliste ?? []).flatMap((c) => (c.welle_nr === 0 && c.komponente_id ? [c.komponente_id] : []))), [daten]);
  const zeilen = useMemo(() => passZeilen(wellen, daten?.ohneWelle ?? [], ohneWelleIds), [wellen, daten, ohneWelleIds]);
  const stand = passStand(zeilen, aufgaben);
  const gruppen = nachKategorie(passSuchen(zeilen, aufgaben, filter, suche));

  /** Abhaken für genau diese Welle; die Datenbank setzt Zeitpunkt und Person. Bei einem Fehler geht das Häkchen zurück. */
  async function abhaken(z: PassZeile, an: boolean) {
    if (!daten) return;
    if (an && !kuerzel) return melden({ art: "fehler", text: KUERZEL_FEHLT, z, an });
    // Nur die Meldung dieser Zeile räumen (z.B. beim Wiederholen); der Fehler einer anderen Zeile bleibt stehen.
    if (meldeJetzt.current?.art !== "fehler" || meldeJetzt.current.z === z) melden(null);
    const k = schluessel(z.komponenteId, z.nr);
    const vorher = aufgaben.get(k);
    const n = (lauf.current.get(k) ?? 0) + 1;
    lauf.current.set(k, n);
    beruehrt.current.add(k);
    setAufgaben((m) => new Map(m).set(k, { komponente_id: z.komponenteId, welle_nr: z.nr, zustaendig: m.get(k)?.zustaendig ?? null, erledigt_am: an ? new Date().toISOString() : null }));
    const r = await checklisteSpeichern(daten.saisonId, z.komponenteId, [z.nr], { erledigt_am: an ? new Date().toISOString() : null, kuerzel: an ? kuerzel : null });
    // Wurde dieselbe Zeile inzwischen nochmals angetippt, zählt nur die jüngste Antwort.
    if (lauf.current.get(k) !== n) return;
    lauf.current.delete(k);
    if ("fehler" in r) {
      // Nur diese Zeile zurücksetzen: Häkchen anderer Zeilen, die inzwischen gespeichert sind, bleiben.
      setAufgaben((m) => {
        const neu = new Map(m);
        if (vorher) neu.set(k, vorher);
        else neu.delete(k);
        return neu;
      });
      return melden({ art: "fehler", text: `${z.komponente} nicht gespeichert: ${r.fehler}`, z, an });
    }
    setAufgaben((m) => {
      const neu = new Map(m);
      for (const a of r.zeilen) neu.set(schluessel(a.komponente_id, a.welle_nr), a);
      return neu;
    });
    melden({ art: "ok", text: an ? `${z.komponente} erledigt.` : `${z.komponente} wieder offen.`, z, an });
    // «Haltbar bis» rechnet die Datenbank ab dem Produktionstag: frisch holen.
    nachladen(false, true);
  }

  return (
    <>
      <header className="pl-head">
        <div>
          <div className="pl-crumb">Produktion Hünenberg · {daten?.saison ?? <Skeleton variant="zahl" />}</div>
          <h1 className="pl-h1">Küchenpass</h1>
          {zeilen.length ? <div className="pl-sub">Alle Wellen der Saison, nach Kategorie</div> : null}
        </div>
      </header>

      {umschalter}

      {fehler ? <Notice role="alert" title="Küchenpass nicht geladen">{fehler}</Notice> : null}
      {daten === null ? <Notice title="Keine Saison">Es gibt noch keine Saison mit Anlässen.</Notice> : null}
      {daten && !zeilen.length ? (
        <Notice title="Noch keine Wellen">
          Wellen entstehen, sobald Komponenten eine Systemzuteilung mit Haltbarkeit haben. <a href="/systemzuteilung/">Zur Systemzuteilung</a>
        </Notice>
      ) : null}
      {daten === undefined && !fehler ? <Skeleton variant="zeile" label="Küchenpass wird geladen" /> : null}

      {zeilen.length ? (
        <>

          <div className="pl-list-row">
            <span className="pl-lead pl-mono">{formatZahl(stand.erledigt)} / {formatZahl(stand.total)}</span>
            <span className="pl-progress" role="progressbar" aria-label="Küchenpass erledigt" aria-valuemin={0} aria-valuemax={stand.total} aria-valuenow={stand.erledigt}>
              <span className="pl-progress__bar" style={{ width: `${stand.total ? (stand.erledigt / stand.total) * 100 : 0}%` }} />
            </span>
          </div>
          <div className="pl-actions">
            <span className="pl-small">{standText(stand0)}; lädt jede Minute nach</span>
            <Button onClick={() => nachladen(true)}>{laedtNach ? "Wird geladen …" : "Aktualisieren"}</Button>
          </div>

          <KuerzelFeld id="pass-kuerzel" wert={kuerzel} onChange={(k) => { setKuerzel(k); kuerzelMerken(k, heuteZuerich()); }} />

          <TextField
            id="pass-suche"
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

          {gruppen.length ? (
            gruppen.map((g) => (
              <section key={g.kategorie}>
                <h2 className="pl-section-title">{g.kategorie}</h2>
                {g.zeilen.map((z) => {
                  const fertig = istErledigt(z, aufgaben);
                  const zustaendig = aufgaben.get(schluessel(z.komponenteId, z.nr))?.zustaendig;
                  const zuteilung = stamm?.zuteilung.get(z.komponenteId);
                  // Die Haltbarkeit kommt aus dem geladenen Stand. Passt er nicht zum Häkchen (eben angetippt, Nachladen läuft noch
                  // oder ist gescheitert), steht kein Datum da statt eines mit falscher Grundlage.
                  const c = checkliste.get(schluessel(z.komponenteId, z.nr));
                  const passt = !c || c.haltbar_grundlage === undefined || (c.haltbar_grundlage === "produziert") === fertig;
                  const lager = { konservierung: passKonservierung(zuteilung), haltbar: passt ? passHaltbar(c, z.haltbarBis) : "haltbar bis …" };
                  const slug = zuteilung?.rezept_id ? stamm?.slug.get(zuteilung.rezept_id) : undefined;
                  const teil = daten ? teilStand.get(teilSchluessel({ art: "welle", saisonId: daten.saisonId, welle: z.nr }, z.komponenteId)) : undefined;
                  return (
                    <div key={schluessel(z.komponenteId, z.nr)} className={fertig ? "pl-pass pl-pass--erledigt" : "pl-pass"}>
                      <div className="pl-pass__haken">
                        <label className="pl-pass__kaestchen">
                          <input type="checkbox" checked={fertig} onChange={(e) => abhaken(z, e.target.checked)} aria-label={fertig ? `${z.komponente}: zurücknehmen` : `${z.komponente}: abhaken`} />
                        </label>
                        <span className="pl-pass__text">
                          <span className="pl-pass__name">{z.komponente}</span>
                          <span className="pl-pass__lager">
                            {stamm ? (
                              <>
                                <span>{lager.konservierung}</span>
                                <span>{lager.haltbar}</span>
                              </>
                            ) : (
                              <Skeleton variant="zahl" />
                            )}
                          </span>
                          <span className="pl-small">{passWelleText(z)}</span>
                          {zustaendig ? <span className="pl-small">{zustaendig}</span> : null}
                          {teil ? (
                            <span className="pl-small" title={teil.herleitung ?? undefined}>
                              {teil.stand_text}
                              <span className="pl-progress" role="progressbar" aria-label={`${z.komponente} produziert`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={balkenBreite(teil)}>
                                <span className="pl-progress__bar" style={{ width: `${balkenBreite(teil)}%` }} />
                              </span>
                            </span>
                          ) : null}
                        </span>
                        <span className="pl-pass__menge">{formatWellenMenge(z.menge, z.mengeBekannt, z.einheit)}</span>
                      </div>
                      {/* Teilmengen und Termine gibt es nur in einer Welle (Datenbank: welle_nr > 0). */}
                      {(!fertig || teil) && z.einheit && z.nr > 0 ? (
                        <button type="button" className="pl-pass__rezept" onClick={() => setTeilZeile(z)} aria-label={`Teilmenge für ${z.komponente} erfassen`}>
                          {teil ? "Teilmengen" : "Teilmenge"}
                        </button>
                      ) : null}
                      {planen && !fertig && z.nr > 0 ? (
                        <button type="button" className="pl-pass__rezept" onClick={() => setEinplanen(z)} aria-label={`${z.komponente} auf einen Tag einplanen`}>Einplanen</button>
                      ) : null}
                      {/* Etiketten gibt es erst für abgehakte Zeilen, und erst wenn der Stand der Datenbank das Häkchen kennt. */}
                      {fertig && c?.erledigt_am && c.haltbarkeit_tage != null && z.nr > 0 ? (
                        <button type="button" className="pl-pass__rezept" onClick={() => setEtiketten(z)} aria-label={`Etiketten für ${z.komponente}`}>Etiketten</button>
                      ) : null}
                      {/* Ohne Haltbarkeit keine Etiketten: zuerst die Systemzuteilung erfassen. */}
                      {zuteilen && (z.nr === 0 || (c && c.haltbarkeit_tage == null)) ? (
                        <a className="pl-pass__rezept" href={passZuteilungHref(z.komponenteId)} aria-label={`Systemzuteilung ${z.komponente} erfassen`}>Zuteilen</a>
                      ) : null}
                      {slug ? (
                        <a className="pl-pass__rezept" href={passRezeptHref(slug, z.nr)} aria-label={`Rezept ${z.komponente}`}>Rezept</a>
                      ) : null}
                    </div>
                  );
                })}
              </section>
            ))
          ) : (
            <p className="pl-muted" role="status">
              {suche.trim() ? `Kein Produkt «${suche.trim()}» in dieser Saison.` : filter === "offen" ? `Alles erledigt: alle ${formatZahl(stand.total)} Komponenten sind abgehakt.` : filter === "erledigt" ? "Noch nichts abgehakt." : "Keine Komponenten in dieser Saison."}
            </p>
          )}

          <p className="pl-small">
            Menge aus dem Wellen-Vorschlag, ohne Welle aus der Produktionsliste. Etiketten gibt es, sobald die Komponente abgehakt ist und eine Haltbarkeit hat; sonst zuerst «Zuteilen». «Haltbar bis» rechnet ab dem Produktionsdatum: abgehakt gilt der Tag des Abhakens, sonst das Datum im Wellenplan, sonst der späteste Produktionstag.{planen ? <> Zuständig und Termine ändern im <a href="/produktion/wellen/">Wellenplan</a>.</> : null}
          </p>
        </>
      ) : null}

      {etiketten && daten ? (
        <EtikettenDialog
          key={schluessel(etiketten.komponenteId, etiketten.nr)}
          herkunft={{ art: "welle", saisonId: daten.saisonId, welle: etiketten.nr }}
          komponenteId={etiketten.komponenteId}
          komponente={etiketten.komponente}
          einheit={etiketten.einheit}
          grundlage={(() => {
            const c = checkliste.get(schluessel(etiketten.komponenteId, etiketten.nr));
            return { produziert_am: c?.produziert_am ?? null, haltbar_bis: c?.haltbar_bis ?? null, haltbarkeit_tage: c?.haltbarkeit_tage ?? null };
          })()}
          onClose={() => setEtiketten(null)}
          onErstellt={() => nachladen(false, true)}
        />
      ) : null}

      {einplanen && daten ? (
        <EinplanenDialog
          key={`termin|${schluessel(einplanen.komponenteId, einplanen.nr)}`}
          herkunft={{ art: "welle", saisonId: daten.saisonId, welle: einplanen.nr }}
          komponenteId={einplanen.komponenteId}
          komponente={einplanen.komponente}
          einheit={einplanen.einheit}
          zeileMenge={formatWellenMenge(einplanen.menge, einplanen.mengeBekannt, einplanen.einheit)}
          onClose={() => setEinplanen(null)}
        />
      ) : null}

      {teilZeile && teilZeile.einheit && daten ? (
        <TeilproduktionDialog
          key={`teil|${schluessel(teilZeile.komponenteId, teilZeile.nr)}`}
          herkunft={{ art: "welle", saisonId: daten.saisonId, welle: teilZeile.nr }}
          komponenteId={teilZeile.komponenteId}
          komponente={teilZeile.komponente}
          einheit={teilZeile.einheit}
          bedarf={teilZeile.menge}
          onClose={() => setTeilZeile(null)}
          onGeaendert={() => nachladen(false, true)}
          onEtiketten={(teil, grundlage) => {
            setTeilEtiketten({ z: teilZeile, teil, grundlage });
            setTeilZeile(null);
          }}
        />
      ) : null}

      {teilEtiketten && daten ? (
        <EtikettenDialog
          key={`teil|${teilEtiketten.teil.id}`}
          herkunft={{ art: "teil", teilId: teilEtiketten.teil.id, label: teilLabel({ art: "welle", saisonId: daten.saisonId, welle: teilEtiketten.z.nr }, teilEtiketten.teil.produziert_am) }}
          komponenteId={teilEtiketten.z.komponenteId}
          komponente={teilEtiketten.z.komponente}
          einheit={teilEtiketten.teil.einheit}
          grundlage={teilEtiketten.grundlage}
          onClose={() => setTeilEtiketten(null)}
          onErstellt={() => nachladen(false, true)}
        />
      ) : null}

      <Meldezeile
        tone={melde?.art === "fehler" ? "fehler" : "status"}
        actionLabel={melde ? (melde.art === "fehler" ? "Nochmals versuchen" : "Rückgängig") : undefined}
        onAction={() => melde && abhaken(melde.z, melde.art === "fehler" ? melde.an : !melde.an)}
        onClose={() => melden(null)}
      >
        {melde?.text}
      </Meldezeile>
    </>
  );
}
