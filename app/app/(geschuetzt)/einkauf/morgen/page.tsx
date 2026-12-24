"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button, Card, EmptyState, Notice, SegmentedControl, Skeleton, StatusPill, TextField } from "@/lib/planer";
import { supabase } from "@/lib/supabase";
import { formatDatum, formatMengeLesbar } from "@/lib/format";
import { formatChf } from "@/lib/offerte";
import { fehlerText } from "@/lib/fehler";
import { heuteZuerich, type PreisZeile } from "@/lib/preisliste";
import { naechsteArbeitstage, tagLesen } from "@/lib/tagesliste";
import { KUERZEL_FEHLT, kuerzelLesen, kuerzelMerken } from "@/lib/kuerzel";
import {
  basisLagerText,
  OHNE_ARTIKEL, bestellZeile, mengeText, nachLieferant, naechsterProduktionstag, quelleText, tagKurz,
  type EinkaufPosition, type EinkaufTag,
} from "@/lib/einkauf-tag";
import { useStufe } from "@/components/Anmeldung";
import { darf } from "@/lib/stufe";
import { KuerzelFeld } from "@/components/KuerzelFeld";
import { PatisserieHinweis, usePatisserie } from "@/components/Patisserie";
import { nurPatisserieNamen, ohnePatisserie, patisserieNamen } from "@/lib/patisserie";
import { ArtikelBearbeiten } from "@/components/einkauf/ArtikelBearbeiten";
import { ArtikelWaehlen, type GewaehlterArtikel } from "@/components/einkauf/ArtikelWaehlen";

type Lieferant = { id: string; name: string };

/** Tag aus der Adresse (?tag=JJJJ-MM-TT), sonst der nächste Produktionstag. */
function tagStart(heute: string): string {
  if (typeof window === "undefined") return naechsterProduktionstag(heute);
  const t = new URLSearchParams(window.location.search).get("tag");
  return t ? tagLesen(t, naechsterProduktionstag(heute)) : naechsterProduktionstag(heute);
}

type Haken = { kuerzel: string | null; erfasst_am: string };

/** Liste des Tages und die Häkchen «bestellt» (Tabelle einkauf_tag_bestellt, gilt auf allen Geräten). */
async function laden(tag: string): Promise<{ liste: EinkaufTag; haken: Map<string, Haken> }> {
  const [r, h] = await Promise.all([
    supabase.rpc("einkauf_tag", { p_tag: tag }),
    supabase.from("einkauf_tag_bestellt").select("schluessel, kuerzel, erfasst_am").eq("tag", tag),
  ]);
  if (r.error) throw r.error;
  if (h.error) throw h.error;
  return { liste: r.data as unknown as EinkaufTag, haken: new Map(h.data.map((x) => [x.schluessel, { kuerzel: x.kuerzel, erfasst_am: x.erfasst_am }])) };
}

const uhrzeit = (iso: string) => new Date(iso).toLocaleTimeString("de-CH", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Zurich" });

export default function EinkaufMorgen() {
  const stufe = useStufe();
  const planen = darf(stufe, "planen");
  const preise = darf(stufe, "preise");
  const heute = heuteZuerich();
  const [tag, setTag] = useState(() => tagStart(heute));
  const [alles, setDaten] = useState<EinkaufTag | null>(null);
  const { zeigen, komponente: patKomponente } = usePatisserie();
  const [haken, setHaken] = useState<Map<string, Haken>>(new Map());
  const [lieferanten, setLieferanten] = useState<Lieferant[]>([]);
  const [fehler, setFehler] = useState<string | null>(null);
  const [meldung, setMeldung] = useState("");
  const meldungRef = useRef<HTMLParagraphElement>(null);
  const [kuerzel, setKuerzel] = useState(() => (typeof window === "undefined" ? "" : kuerzelLesen(heute)));
  const [arbeitet, setArbeitet] = useState(false);
  const [bearbeiten, setBearbeiten] = useState<PreisZeile | null>(null);
  const [waehlen, setWaehlen] = useState<EinkaufPosition | null>(null);
  const [waehlenFehler, setWaehlenFehler] = useState<string | null>(null);
  const anfrage = useRef(0);

  const neuLaden = useCallback(() => {
    const nr = ++anfrage.current;
    return laden(tag).then(
      (d) => {
        if (nr !== anfrage.current) return;
        setDaten(d.liste);
        setHaken(d.haken);
        setFehler(null);
      },
      (e: Error) => {
        if (nr === anfrage.current) setFehler(fehlerText(e));
      },
    );
  }, [tag]);

  useEffect(() => {
    void neuLaden();
  }, [neuLaden]);

  useEffect(() => {
    supabase.from("lieferant").select("id, name").eq("aktiv", true).order("name").then((r) => setLieferanten(r.data ?? []));
  }, []);

  const melden = (text: string) => {
    setMeldung(text);
    requestAnimationFrame(() => meldungRef.current?.focus());
  };

  function tagWaehlen(t: string) {
    setTag(t);
    setDaten(null);
    const u = new URL(window.location.href);
    u.searchParams.set("tag", t);
    window.history.replaceState(null, "", u);
  }

  const daten = useMemo(() => {
    if (!alles) return null;
    const namen = patisserieNamen([...alles.produktion, ...alles.ohne_weg], patKomponente);
    const nur = (z: { fuer: string | null }) => nurPatisserieNamen(z.fuer, namen);
    const ist = (z: { komponente_id: string }) => patKomponente(z.komponente_id);
    return {
      ...alles,
      produktion: ohnePatisserie(alles.produktion, zeigen, ist),
      ohne_weg: ohnePatisserie(alles.ohne_weg, zeigen, ist),
      positionen: ohnePatisserie(alles.positionen, zeigen, nur),
      basiskomponenten: ohnePatisserie(alles.basiskomponenten ?? [], zeigen, nur),
    };
  }, [alles, zeigen, patKomponente]);
  const weg = alles && daten ? alles.produktion.length - daten.produktion.length : 0;
  const gruppen = useMemo(() => nachLieferant(daten?.positionen ?? []), [daten]);
  const tagOptionen = useMemo(() => {
    const o = naechsteArbeitstage(heute, 4).map((t) => ({ value: t, label: tagKurz(t) }));
    if (!o.some((x) => x.value === tag)) o.push({ value: tag, label: tagKurz(tag) });
    return o;
  }, [heute, tag]);

  async function aufBestellliste(ps: EinkaufPosition[], titel: string) {
    if (!ps.length || arbeitet) return;
    setArbeitet(true);
    const r = await supabase.from("bestell_position").insert(ps.map((p) => bestellZeile(p, tag, kuerzel)));
    setArbeitet(false);
    if (r.error) return setFehler(`Nicht auf die Bestellliste gesetzt: ${fehlerText(r.error)}`);
    await neuLaden();
    melden(ps.length === 1 ? `${titel} steht auf der Bestellliste.` : `${ps.length} Positionen (${titel}) stehen auf der Bestellliste.`);
  }

  async function abhaken(p: EinkaufPosition, an: boolean) {
    if (an && !kuerzel) {
      setFehler(KUERZEL_FEHLT);
      return;
    }
    setFehler(null);
    // Sofort zeigen; bei einem Fehler zurück auf den Stand der Datenbank.
    setHaken((alt) => {
      const neu = new Map(alt);
      if (an) neu.set(p.schluessel, { kuerzel, erfasst_am: new Date().toISOString() });
      else neu.delete(p.schluessel);
      return neu;
    });
    const r = an
      ? await supabase.from("einkauf_tag_bestellt").upsert({ tag, schluessel: p.schluessel, kuerzel }, { onConflict: "tag,schluessel" })
      : await supabase.from("einkauf_tag_bestellt").delete().eq("tag", tag).eq("schluessel", p.schluessel);
    if (r.error) {
      setFehler(`Häkchen nicht gespeichert: ${fehlerText(r.error)}`);
      await neuLaden();
    }
  }

  async function grundvorrat(p: { artikel_id: string | null; zutat: string | null; artikel: string }, an: boolean) {
    if (arbeitet) return;
    setArbeitet(true);
    const bezeichnung = p.artikel_id ? null : (p.zutat ?? p.artikel).trim().toLowerCase();
    const r = an
      ? await supabase.from("einkauf_grundvorrat").insert(p.artikel_id ? { artikel_id: p.artikel_id } : { bezeichnung })
      : p.artikel_id
        ? await supabase.from("einkauf_grundvorrat").delete().eq("artikel_id", p.artikel_id)
        : await supabase.from("einkauf_grundvorrat").delete().eq("bezeichnung", bezeichnung ?? "");
    setArbeitet(false);
    if (r.error) return setFehler(fehlerText(r.error));
    await neuLaden();
    melden(an ? `${p.artikel} gilt als Grundvorrat und steht nicht mehr auf der Liste.` : `${p.artikel} steht wieder auf der Liste.`);
  }

  async function preisOeffnen(p: EinkaufPosition) {
    if (!p.artikel_id) return;
    const r = await supabase.from("preisliste").select("*").eq("id", p.artikel_id).maybeSingle();
    if (r.error || !r.data) return setFehler(r.error ? fehlerText(r.error) : "Artikel nicht gefunden.");
    setBearbeiten(r.data);
  }

  async function artikelGewaehlt(a: GewaehlterArtikel) {
    if (!waehlen?.zutat) return;
    setArbeitet(true);
    setWaehlenFehler(null);
    // Alle Rezept-Zutaten mit derselben Bezeichnung (ohne Artikel) bekommen diesen Artikel, nicht nur die dieser Saison.
    const r = await supabase.rpc("zutat_artikel_zuordnen", {
      p_saison: "00000000-0000-0000-0000-000000000000",
      p_schluessel: waehlen.zutat.trim().toLowerCase(),
      p_artikel: a.id,
      p_weitere: true,
    });
    setArbeitet(false);
    if (r.error) return setWaehlenFehler(fehlerText(r.error));
    const zutat = waehlen.zutat;
    setWaehlen(null);
    await neuLaden();
    melden(`${zutat}: Artikel ${a.name} zugeordnet (${r.data} Zutaten in den Rezepten).`);
  }

  function zeile(p: EinkaufPosition) {
    const h = haken.get(p.schluessel);
    const info = [
      h ? `bestellt${h.kuerzel ? ` · ${h.kuerzel}` : ""} ${uhrzeit(h.erfasst_am)}` : null,
      p.artikelnummer ? `Art. ${p.artikelnummer}` : null,
      p.fuer ? `für ${p.fuer}` : null,
      p.offen_grund,
      preise && p.artikel_id ? (p.preis_pro_einheit === null ? "[Preis]" : `${formatChf(p.preis_pro_einheit)} / ${p.einheit ?? "[Einheit]"}`) : null,
      p.auf_bestellliste !== null ? `schon auf der Bestellliste: ${formatMengeLesbar(p.auf_bestellliste, p.einheit === "Liter" ? "l" : p.einheit)}` : null,
    ].filter(Boolean) as string[];
    return (
      <div key={p.schluessel} className={h ? "pl-pass pl-pass--erledigt" : "pl-pass"}>
        <div className="pl-pass__haken">
          <label className="pl-pass__kaestchen">
            <input
              type="checkbox"
              checked={!!h}
              onChange={(e) => void abhaken(p, e.target.checked)}
              aria-label={h ? `${p.artikel}: Häkchen «bestellt» entfernen` : `${p.artikel}: als bestellt abhaken`}
            />
          </label>
          <span className="pl-pass__text">
            <span className="pl-pass__name">
              {p.artikel} {p.zukauf ? <StatusPill status="info">Zukauf</StatusPill> : null}
            </span>
            {info.length ? <span className="pl-pass__lager">{info.map((t, i) => <span key={i}>{t}</span>)}</span> : null}
            {p.herleitung ? <span className="pl-small pl-print-hide" title="Herleitung">{p.herleitung}</span> : null}
          </span>
          <span className="pl-pass__menge">{mengeText(p)}</span>
        </div>
        <span className="pl-actions pl-print-hide">
          <button type="button" className="pl-pass__rezept" disabled={arbeitet} onClick={() => void aufBestellliste([p], p.artikel)} aria-label={`${p.artikel} auf die Bestellliste`}>
            Bestellen
          </button>
          {planen && p.artikel_id ? (
            <button type="button" className="pl-pass__rezept" onClick={() => void preisOeffnen(p)} aria-label={`${p.artikel}: Preis und Lieferant ergänzen`}>
              Preis / Lieferant
            </button>
          ) : null}
          {planen && !p.artikel_id ? (
            <button type="button" className="pl-pass__rezept" onClick={() => { setWaehlenFehler(null); setWaehlen(p); }} aria-label={`${p.artikel}: Artikel wählen`}>
              Artikel wählen
            </button>
          ) : null}
          {planen ? (
            <button type="button" className="pl-pass__rezept" disabled={arbeitet} onClick={() => void grundvorrat(p, true)} aria-label={`${p.artikel} ist Grundvorrat, nicht mehr auf die Liste`}>
              Grundvorrat
            </button>
          ) : null}
        </span>
      </div>
    );
  }

  const summe = (ps: EinkaufPosition[]) => {
    if (!preise) return null;
    const k = ps.filter((p) => p.artikel_id);
    if (!k.length) return null;
    const alle = k.every((p) => p.kosten_chf !== null);
    const s = k.reduce((a, p) => a + (p.kosten_chf ?? 0), 0);
    return alle ? `ca. ${formatChf(s)}` : `ca. ${formatChf(s)} + [Preis]`;
  };

  return (
    <>
      <header className="pl-head">
        <div>
          <div className="pl-crumb">Einkauf · Produktion Hünenberg</div>
          <h1 className="pl-h1">Einkauf für {tagKurz(tag)}</h1>
          <div className="pl-sub">
            Was am {formatDatum(tag)} produziert wird, über die Rezepte zusammengezählt. Ohne Lagerware, ohne was aus dem Lager kommt, ohne Erledigtes und ohne Grundvorräte.
          </div>
        </div>
        <div className="pl-actions pl-actions--unten pl-print-hide">
          <Button href="/bestellen/">Zur Bestellliste</Button>
          <Button icon="print" onClick={() => window.print()} disabled={!daten}>Drucken / PDF</Button>
        </div>
      </header>

      <div className="pl-filter pl-print-hide">
        <SegmentedControl label="Produktionstag" value={tag} onChange={tagWaehlen} options={tagOptionen} />
        <div className="pl-filter__zeile">
        <TextField
          id="einkauf-tag"
          type="date"
          label="Anderer Tag"
          value={tag}
          onChange={(e) => {
            const v = (e as { target: HTMLInputElement }).target.value;
            if (tagLesen(v, "") === v) tagWaehlen(v);
          }}
        />
        <KuerzelFeld id="einkauf-kuerzel" wert={kuerzel} onChange={(k) => { setKuerzel(k); kuerzelMerken(k, heute); }} />
        </div>
      </div>

      <p className="pl-small" role="status" tabIndex={-1} ref={meldungRef}>{meldung}</p>
      {fehler ? <Notice role="alert" title="Fehler">{fehler}</Notice> : null}
      {!daten && !fehler ? <Skeleton variant="zeile" rows={6} label="Einkaufsliste wird gerechnet" /> : null}

      {daten ? (
        <>
          <PatisserieHinweis anzahl={weg} was={["Produktion", "Produktionen"]} />
          {weg ? <p className="pl-small">Artikel, die Küche und Patisserie brauchen, stehen mit der ganzen Menge in der Liste.</p> : null}
          <Card
            title="Was produziert wird"
            meta={daten.produktion.length ? `${daten.produktion.length} ${daten.produktion.length === 1 ? "Produkt" : "Produkte"} · Einplanen auf «Heute» oder im Küchenpass` : undefined}
          >
            {daten.produktion.length ? (
              <ul className="pl-small">
                {daten.produktion.map((z, i) => (
                  <li key={`${z.komponente_id}-${i}`} title={z.herleitung}>
                    <strong>{z.komponente}</strong> · {formatMengeLesbar(z.menge, z.einheit)} · {z.bezug ?? "[Bezug]"} · {quelleText(z.quelle)}
                    {z.weg === "offen" ? " · kein Rezept, kein Artikel" : z.weg === "zukauf" ? " · Zukauf" : ""}
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState title={`Für ${tagKurz(tag)} ist nichts eingeplant`} text="Auf «Heute» oder im Küchenpass «Einplanen» wählen; die Zutaten erscheinen dann hier." />
            )}
          </Card>

          {daten.ohne_weg.length ? (
            <Notice title="Ohne Rezept und ohne Artikel">
              {daten.ohne_weg.map((o) => o.komponente).join(", ")}: in der Systemzuteilung ein Rezept oder einen Hauptartikel hinterlegen, sonst fehlt es auf der Liste.
            </Notice>
          ) : null}

          {daten.basiskomponenten?.length ? (
            <Card
              title="Basiskomponenten: nicht einkaufen"
              meta="Eigene Charge oder aus dem Lager; ihre Zutaten stehen nur auf der Liste, wenn die Basiskomponente selbst eingeplant ist"
            >
              <ul className="pl-small">
                {daten.basiskomponenten.map((b) => (
                  <li key={b.rezept_id} title={b.herleitung ?? undefined}>
                    <strong>{b.komponente}</strong> · {formatMengeLesbar(b.menge_kg, b.lager_einheit ?? "kg")} für {b.fuer ?? "[Produkt]"} · {basisLagerText(b)}
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          {gruppen.map((g) => {
            const bestellbar = g.positionen.filter((p) => !haken.has(p.schluessel));
            const abgehakt = g.positionen.length - bestellbar.length;
            const s = summe(g.positionen);
            return (
              <Card
                key={g.schluessel}
                title={g.titel}
                meta={[
                  `${g.positionen.length} ${g.positionen.length === 1 ? "Position" : "Positionen"}`,
                  abgehakt ? `${abgehakt} bestellt` : null,
                  s,
                  g.schluessel === OHNE_ARTIKEL ? "Zutaten aus den Rezepten ohne Artikel: Menge laut Rezept" : null,
                ].filter(Boolean).join(" · ")}
                actions={
                  <span className="pl-print-hide">
                    <Button disabled={arbeitet || !bestellbar.length} onClick={() => void aufBestellliste(bestellbar, g.titel)}>{abgehakt ? "Offene auf die Bestellliste" : "Alle auf die Bestellliste"}</Button>
                  </span>
                }
              >
                {g.positionen.map(zeile)}
              </Card>
            );
          })}

          {daten.produktion.length && !gruppen.length ? <EmptyState title="Nichts einzukaufen" text="Alles, was eingeplant ist, ist Grundvorrat, Lagerware oder kommt aus dem Lager." /> : null}

          {daten.grundvorrat.length ? (
            <details className="pl-print-hide">
              <summary className="pl-small">{daten.grundvorrat.length} Grundvorräte nicht auf der Liste (Salz, Mehl, Öl …)</summary>
              {daten.grundvorrat.map((g) => (
                <div key={g.schluessel} className="pl-pass">
                  <div className="pl-pass__haken">
                    <span className="pl-pass__text"><span className="pl-pass__name">{g.artikel}</span></span>
                  </div>
                  {planen ? (
                    <button type="button" className="pl-pass__rezept" disabled={arbeitet} onClick={() => void grundvorrat(g, false)} aria-label={`${g.artikel} wieder auf die Liste`}>
                      Wieder auf die Liste
                    </button>
                  ) : null}
                </div>
              ))}
            </details>
          ) : null}
          <p className="pl-small pl-print-hide">
            Häkchen = schon bestellt (gilt auf allen Geräten, mit Kürzel). «Bestellen» setzt die Position mit Menge, Artikelnummer und Lieferant auf die Seite Bestellen; bestellt wird dort am Abend. Mengen sind auf 2 Stellen aufgerundet, ohne Gebinde.
          </p>
        </>
      ) : null}

      {bearbeiten ? (
        <ArtikelBearbeiten
          key={bearbeiten.id ?? "neu"}
          zeile={bearbeiten}
          lieferanten={lieferanten}
          onClose={() => setBearbeiten(null)}
          onGespeichert={async (text) => {
            setBearbeiten(null);
            await neuLaden();
            melden(text);
          }}
        />
      ) : null}

      <ArtikelWaehlen
        key={waehlen?.schluessel ?? "zu"}
        titel={waehlen ? `Artikel für «${waehlen.zutat ?? waehlen.artikel}»` : "Artikel wählen"}
        meta="Gilt für alle Rezepte mit dieser Zutat ohne Artikel."
        vorgabe={waehlen?.zutat ?? undefined}
        offen={waehlen !== null}
        gesperrt={arbeitet}
        fehler={waehlenFehler}
        onClose={() => setWaehlen(null)}
        onWahl={(a) => void artikelGewaehlt(a)}
      />
    </>
  );
}
