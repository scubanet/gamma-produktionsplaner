"use client";

// Auslastung (Auftrag Dominik 01.01.2027): pro Produktionstag, ob alles rechtzeitig kalt wird, wie viele Leute es braucht und
// was noch einzuplanen ist; dazu, was an Lager übrig bleibt und welche Rezepte vor dem Anlass zu prüfen sind.
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Card, DataTable, Dialog, EmptyState, KpiTile, Notice, SegmentedControl, Select, Skeleton, StatusPill, type DataTableColumn } from "@/lib/planer";
import { supabase } from "@/lib/supabase";
import { alleSeiten } from "@/lib/seiten";
import { formatDatum, formatZahl } from "@/lib/format";
import { fehlerText } from "@/lib/fehler";
import { tagKurz } from "@/lib/tagesliste";
import { merken, useGemerkt } from "@/lib/zwischenspeicher";
import { ausgeblendet, ohnePatisserie } from "@/lib/patisserie";
import { PatisserieHinweis, usePatisserie } from "@/components/Patisserie";
import { useBestaetigen } from "@/components/Bestaetigen";
import { useStufe } from "@/components/Anmeldung";
import { darf } from "@/lib/stufe";
import { Kapazitaet } from "@/components/produktion/Kapazitaet";
import {
  amTag, einplanZeilen, fensterText, FREI_ART, freiSortieren, KUEHLWEGE, kuehlwegLabel, leuteText, mengeKurz, PRUEF_STAND, pruefungSortieren, standPill,
  type Deckung, type Frei, type Kuehlgeraet, type Pruefung, type Tag, type Team, type Vorschlag,
} from "@/lib/auslastung";

type Leer = { anlassId: string; anlass: string; anzahl: number };
type Daten = { tage: Tag[]; vorschlag: Vorschlag[]; deckung: Deckung | null; geraete: Kuehlgeraet[]; team: Team | null; leer: Leer[] };
type Ansicht = "tage" | "lager" | "rezepte";

async function laden(): Promise<Daten> {
  const [tage, vorschlag, deckung, geraete, team, sammel] = await Promise.all([
    supabase.from("produktion_auslastung_heute").select("*").order("tag").limit(400),
    alleSeiten<Vorschlag>((von, bis) => supabase.from("produktion_vorschlag_heute").select("*").order("tag").order("produkt").order("erster_bedarf").range(von, bis)),
    supabase.from("produktion_deckung_heute").select("*").maybeSingle(),
    supabase.from("kuehlgeraet").select("*").order("reihenfolge"),
    supabase.from("team_rahmen").select("*").maybeSingle(),
    alleSeiten<{ anlass_id: string | null; anzahl: number | null }>((von, bis) =>
      supabase.from("gericht_sammelliste").select("anlass_id, anzahl").eq("ohne_kueche", false).gte("bis", new Date().toISOString().slice(0, 10)).order("anlass_id").order("schluessel").range(von, bis),
    ),
  ]);
  for (const x of [tage, deckung, geraete, team]) if (x.error) throw x.error;
  const proAnlass = new Map<string, number>();
  for (const z of sammel) if (z.anlass_id) proAnlass.set(z.anlass_id, (proAnlass.get(z.anlass_id) ?? 0) + (z.anzahl ?? 0));
  const namen = proAnlass.size ? await supabase.from("anlass").select("id, name").eq("status", "bestaetigt").in("id", [...proAnlass.keys()]) : { data: [], error: null };
  if (namen.error) throw namen.error;
  return {
    tage: tage.data ?? [],
    vorschlag,
    deckung: deckung.data,
    geraete: geraete.data ?? [],
    team: team.data,
    leer: (namen.data ?? []).map((a) => ({ anlassId: a.id, anlass: a.name, anzahl: proAnlass.get(a.id) ?? 0 })),
  };
}

function TagZeile({ t, liste, team, planen, laeuft, onEinplanen, onKuehlweg }: {
  t: Tag;
  liste: Vorschlag[];
  team: Team | null;
  planen: boolean;
  laeuft: boolean;
  onEinplanen: (v: Vorschlag[]) => void;
  onKuehlweg: (v: Vorschlag) => void;
}) {
  const pill = standPill(t);
  const zeilen = einplanZeilen(liste);
  return (
    <details className="pl-details pl-stand">
      <summary>
        <span className="pl-stand__kopf">
          <span className="pl-stand__titel">
            <span>{t.tag ? tagKurz(t.tag) : "[Datum]"}</span>
            <span className="pl-small pl-muted">{formatZahl(t.kg ?? 0)} kg in {t.produkte ?? 0} Produkten{t.produkte_eingeplant ? `, ${t.produkte_eingeplant} schon eingeplant` : ""}</span>
          </span>
          <span className="pl-small">
            <span className="pl-assumed">Blastfreezer {formatZahl(t.blast_stunden ?? 0, 1)} von {t.blast_grenze === null ? "[Stunden]" : formatZahl(t.blast_grenze, 1)} h</span>
            <span className="pl-muted pl-stand__nicht">Eiswasser {formatZahl(t.eis_kg ?? 0)} von {t.eis_grenze === null ? "[Menge]" : formatZahl(t.eis_grenze)} kg</span>
          </span>
          <span className="pl-stand__zahlen">
            <span className="pl-actions">
              <span className="pl-small pl-assumed">{leuteText(t, team)}</span>
              <StatusPill status={pill.status}>{pill.text}</StatusPill>
            </span>
          </span>
        </span>
      </summary>
      <div className="pl-stand__inhalt">
        {liste.length ? (
          <>
            <DataTable
              columns={([
                { key: "produkt", label: "Produkt" },
                { key: "menge", label: "Menge", numeric: true },
                { key: "fenster", label: "Möglich" },
                { key: "anlaesse", label: "Für" },
                {
                  key: "kuehlen",
                  label: "Kühlen",
                  render: (r) => {
                    const v = r.v as Vorschlag;
                    const text = v.kuehlweg_annahme ? <span className="pl-assumed">{kuehlwegLabel(v.kuehlweg)}</span> : kuehlwegLabel(v.kuehlweg);
                    return planen ? <>{text} <Button ariaLabel={`Kühlweg ${v.produkt} ändern`} onClick={() => onKuehlweg(v)}>Ändern</Button></> : text;
                  },
                },
                { key: "herleitung", label: "Herleitung", detail: true },
                {
                  key: "aktion",
                  label: <span className="pl-sr">Aktion</span>,
                  printHidden: true,
                  render: (r) => <Button disabled={laeuft || !einplanZeilen([r.v as Vorschlag]).length} ariaLabel={`${(r.v as Vorschlag).produkt} einplanen`} onClick={() => onEinplanen([r.v as Vorschlag])}>Einplanen</Button>,
                },
              ] as DataTableColumn[]).filter((c) => planen || c.key !== "aktion")}
              rows={liste.map((v, i) => ({
                id: `${v.tag}|${v.produkt_id}|${i}`,
                v,
                produkt: v.produkt,
                menge: mengeKurz(v.menge, v.einheit),
                fenster: fensterText(v),
                anlaesse: v.anlaesse,
                herleitung: v.herleitung,
              }))}
            />
            {planen && zeilen.length > 1 ? (
              <div className="pl-actions pl-print-hide">
                <Button variant="primary" disabled={laeuft} onClick={() => onEinplanen(liste)}>Alle {zeilen.length} an diesem Tag einplanen</Button>
              </div>
            ) : null}
          </>
        ) : (
          <p className="pl-small">Alles für diesen Tag ist eingeplant und steht auf «Heute».</p>
        )}
        <p className="pl-small pl-muted">Herleitung: {t.herleitung}</p>
      </div>
    </details>
  );
}

function Lager({ liste }: { liste: Frei[] }) {
  if (!liste.length) return <EmptyState title="Nichts übrig" text="Alles, was an Lager liegt oder eingeplant ist, braucht ein bestätigter Anlass, bevor es abläuft." />;
  return (
    <>
      <p className="pl-small">
        Was an Lager liegt oder eingeplant ist und bis zum Ablauf kein bestätigter Anlass braucht. Zu viel Eingeplantes zuerst: das lässt sich auf «Heute» noch verkleinern oder löschen.
        Der Rest ist Reserve oder gehört auf die nächste Karte, bevor es abläuft.
      </p>
      <DataTable
        columns={[
          { key: "produkt", label: "Produkt" },
          { key: "art", label: "Stand", render: (r) => { const a = FREI_ART[(r.f as Frei).art ?? ""]; return a ? <StatusPill status={a.status}>{a.text}</StatusPill> : null; } },
          { key: "frei", label: "Übrig", numeric: true },
          { key: "total", label: "Von", numeric: true },
          { key: "bis", label: "Haltbar bis", numeric: true },
          { key: "herleitung", label: "Herleitung", detail: true },
        ]}
        rows={freiSortieren(liste).map((f, i) => ({
          id: `${f.produkt_id}|${i}`,
          f,
          produkt: f.produkt,
          frei: mengeKurz(f.menge_frei, f.einheit) + (f.ohne_menge || f.zuteilung_offen ? " *" : ""),
          total: mengeKurz(f.menge, f.einheit),
          bis: formatDatum(f.verbrauchen_bis),
          herleitung: f.herleitung,
        }))}
      />
      <p className="pl-small">* Bei einem Anlass fehlt zu diesem Produkt die Menge pro Gast oder die Systemzuteilung. Der Bedarf ist grösser als gerechnet.</p>
    </>
  );
}

function Rezepte({ liste }: { liste: Pruefung[] }) {
  const offen = liste.filter((p) => p.stand !== "geprueft");
  if (!offen.length) return <EmptyState title="Alle Rezepte geprüft" text="Für alles, was noch zu produzieren ist, gibt es ein geprüftes Rezept." />;
  return (
    <>
      <p className="pl-small">
        {offen.length} von {liste.length} Produkten, die noch zu produzieren sind, haben kein geprüftes Rezept. Zuoberst steht, was noch nie gekocht wurde: vor dem Produktionstag einmal probieren.
      </p>
      <DataTable
        columns={[
          { key: "produkt", label: "Produkt", render: (r) => { const p = r.p as Pruefung; return p.slug ? <a href={`/rezepte/?r=${encodeURIComponent(p.slug)}`}>{p.produkt}</a> : p.produkt; } },
          { key: "stand", label: "Stand", render: (r) => { const s = PRUEF_STAND[(r.p as Pruefung).stand ?? ""]; return s ? <StatusPill status={s.status}>{s.text}</StatusPill> : null; } },
          { key: "menge", label: "Bedarf", numeric: true },
          { key: "zuletzt", label: "Zuletzt produziert", numeric: true },
          { key: "bis", label: "Produzieren bis", numeric: true },
          { key: "anlaesse", label: "Für" },
          { key: "herleitung", label: "Herleitung", detail: true },
        ]}
        rows={pruefungSortieren(offen).map((p, i) => ({
          id: `${p.produkt_id}|${i}`,
          p,
          menge: mengeKurz(p.menge_bedarf, p.einheit),
          zuletzt: formatDatum(p.zuletzt_produziert),
          bis: formatDatum(p.produzieren_bis),
          anlaesse: p.anlaesse,
          herleitung: p.herleitung,
        }))}
      />
    </>
  );
}

export default function Auslastung() {
  const planen = darf(useStufe(), "planen");
  const { zeigen } = usePatisserie();
  const [ansicht, setAnsicht] = useState<Ansicht>("tage");
  const [daten, setDaten] = useState<Daten | null>(null);
  const [frei, setFrei] = useState<Frei[] | null>(null);
  const [pruefung, setPruefung] = useState<Pruefung[] | null>(null);
  const [fehler, setFehler] = useState<{ titel: string; text: string } | null>(null);
  const [meldung, setMeldung] = useState("");
  const [laeuft, setLaeuft] = useState(false);
  const [wegForm, setWeg] = useState<{ v: Vorschlag; weg: string } | null>(null);
  const [fragen, rueckfrage] = useBestaetigen();
  const anfrage = useRef(0);

  const neuLaden = useCallback(() => {
    const nr = ++anfrage.current;
    return merken("produktion.auslastung", laden()).then(
      (d) => {
        if (nr !== anfrage.current) return;
        setFehler(null);
        setDaten(d);
      },
      (e: Error) => {
        if (nr === anfrage.current) setFehler({ titel: "Auslastung nicht geladen", text: fehlerText(e) });
      },
    );
  }, []);
  useGemerkt<Daten>("produktion.auslastung", (g) => {
    if (!daten) setDaten(g);
  });
  useEffect(() => void neuLaden(), [neuLaden]);

  function ansichtWaehlen(a: string) {
    setAnsicht(a as Ansicht);
    const nicht = (e: Error) => setFehler({ titel: "Liste nicht geladen", text: fehlerText(e) });
    if (a === "lager" && !frei) alleSeiten<Frei>((von, bis) => supabase.from("lager_frei_heute").select("*").order("produkt").order("verbrauchen_bis").order("art").range(von, bis)).then(setFrei, nicht);
    if (a === "rezepte" && !pruefung) alleSeiten<Pruefung>((von, bis) => supabase.from("rezept_pruefung_heute").select("*").order("produkt").order("einheit").range(von, bis)).then(setPruefung, nicht);
  }

  async function einplanen(liste: Vorschlag[]) {
    const zeilen = einplanZeilen(liste);
    setLaeuft(true);
    const r = await supabase.from("lagerproduktion").insert(zeilen);
    if (r.error) setFehler({ titel: "Nicht eingeplant", text: fehlerText(r.error) });
    else {
      setMeldung(`${zeilen.length === 1 ? liste[0].produkt : `${zeilen.length} Produkte`} am ${formatDatum(liste[0].tag)} eingeplant, ans Lager. Ändern oder löschen auf «Heute».`);
      setFrei(null);
      await neuLaden();
    }
    setLaeuft(false);
  }

  async function kuehlwegSpeichern() {
    if (!wegForm?.v.produkt_id) return;
    const { v, weg } = wegForm;
    setWeg(null);
    const r = await supabase.from("produkt").update({ kuehlweg: weg }).eq("id", wegForm.v.produkt_id);
    if (r.error) return setFehler({ titel: "Kühlweg nicht gespeichert", text: fehlerText(r.error) });
    setMeldung(`${v.produkt}: ${kuehlwegLabel(weg)}. Die Tage rechnen neu.`);
    await neuLaden();
  }

  const istPat = (v: { patisserie: boolean | null }) => v.patisserie === true;
  const vorschlag = ohnePatisserie(daten?.vorschlag ?? [], zeigen, istPat);
  const weg = ansicht === "tage" ? ausgeblendet(daten?.vorschlag ?? [], zeigen, istPat) : ansicht === "lager" ? ausgeblendet(frei ?? [], zeigen, istPat) : ausgeblendet(pruefung ?? [], zeigen, istPat);
  const d = daten?.deckung;
  const tage = (daten?.tage ?? []).filter((t) => zeigen || (t.produkte ?? 0) > 0);

  return (
    <>
      <header className="pl-head">
        <div>
          <div className="pl-crumb"><a href="/produktion/">Produktion</a></div>
          <h1 className="pl-h1">Auslastung</h1>
        </div>
        <div className="pl-actions pl-print-hide">
          <Button onClick={() => void neuLaden()}>Neu laden</Button>
          <Button icon="print" onClick={() => window.print()} disabled={!daten}>Drucken / PDF</Button>
        </div>
      </header>
      <p className="pl-lead">
        Schaffen wir die Mengen, und wird alles rechtzeitig kalt? Verteilt, was nach Abzug von Lager und Eingeplantem noch fehlt, auf die Werktage: so spät wie möglich, damit es frisch ist, und früher nur, wo ein Tag sonst zu voll wäre.
      </p>

      {fehler ? <Notice role="alert" title={fehler.titel}>{fehler.text}</Notice> : null}
      <p className="pl-small" role="status" tabIndex={-1}>{meldung}</p>
      {!daten && !fehler ? <Skeleton variant="zeile" rows={6} label="Auslastung wird gerechnet" /> : null}

      {daten ? (
        <>
          {d ? (
            <div className="pl-grid-4">
              <KpiTile label="Bedarf aller Anlässe" value={`${formatZahl(d.bedarf_kg ?? 0)} kg`} detail="bestätigte Anlässe ab heute" />
              <KpiTile label="Aus dem Lager" value={`${formatZahl((d.aus_lager_kg ?? 0) + (d.gepackt_kg ?? 0))} kg`} detail={d.gepackt_kg ? `davon ${formatZahl(d.gepackt_kg)} kg schon gepackt` : "erstes Event zuerst"} />
              <KpiTile label="Eingeplant" value={`${formatZahl(d.eingeplant_kg ?? 0)} kg`} detail="offene Produktion" />
              <KpiTile label="Noch einzuplanen" value={`${formatZahl(d.offen_kg ?? 0)} kg`} detail={`${d.offen_produkte ?? 0} Produkte`} />
            </div>
          ) : null}
          {daten.leer.length ? (
            <Notice
              tone="warn"
              title="Der Bedarf ist grösser als hier gezeigt: diese Gerichte haben noch keine Komponenten"
              items={daten.leer.map((l) => <span key={l.anlassId}>{l.anlass}: {l.anzahl} {l.anzahl === 1 ? "Gericht" : "Gerichte"} · <a href={`/anlaesse/fuellen/?id=${l.anlassId}`}>Gerichte ergänzen</a></span>)}
            />
          ) : null}

          <SegmentedControl label="Ansicht" value={ansicht} onChange={ansichtWaehlen} options={[{ value: "tage", label: "Tage" }, { value: "lager", label: "Zu viel an Lager" }, { value: "rezepte", label: "Rezepte prüfen" }]} />
          <PatisserieHinweis anzahl={weg} was={["Produkt", "Produkte"]} />

          {ansicht === "tage" ? (
            <>
              {tage.length ? (
                <section aria-label="Produktionstage">
                  {tage.map((t) => (
                    <TagZeile
                      key={t.tag}
                      t={t}
                      liste={amTag(vorschlag, t.tag)}
                      team={daten.team}
                      planen={planen}
                      laeuft={laeuft}
                      onKuehlweg={(v) => setWeg({ v, weg: v.kuehlweg ?? "keiner" })}
                      onEinplanen={(l) =>
                        l.length === 1
                          ? void einplanen(l)
                          : fragen({ titel: `${l.length} Produkte am ${formatDatum(l[0].tag)} einplanen?`, text: "Sie kommen als Lagerproduktion auf «Heute» dieses Tages. Mengen und Tag lassen sich dort ändern.", bestaetigen: "Einplanen", aktion: () => einplanen(l) })
                      }
                    />
                  ))}
                </section>
              ) : (
                <EmptyState title="Nichts zu produzieren" text="Lager und Eingeplantes decken alle bestätigten Anlässe." />
              )}
              <Kapazitaet geraete={daten.geraete} team={daten.team} planen={planen} onGespeichert={(t) => { setMeldung(t); void neuLaden(); }} />
            </>
          ) : ansicht === "lager" ? (
            <Card title="Zu viel an Lager">{frei ? <Lager liste={ohnePatisserie(frei, zeigen, istPat)} /> : <Skeleton variant="zeile" rows={5} label="Lager wird gerechnet" />}</Card>
          ) : (
            <Card title="Rezepte prüfen">{pruefung ? <Rezepte liste={ohnePatisserie(pruefung, zeigen, istPat)} /> : <Skeleton variant="zeile" rows={5} label="Rezepte werden geladen" />}</Card>
          )}
        </>
      ) : null}
      <Dialog open={wegForm !== null} id="kuehlweg" title={wegForm?.v.produkt ?? ""} onClose={() => setWeg(null)} actions={<><Button onClick={() => setWeg(null)}>Abbrechen</Button><Button variant="primary" onClick={kuehlwegSpeichern}>Speichern</Button></>}>
        {wegForm ? <Select id="kuehlweg-wahl" label="Wie wird es kalt?" value={wegForm.weg} onChange={(weg) => setWeg({ ...wegForm, weg })} options={KUEHLWEGE} hint="Gilt für dieses Produkt bei allen Anlässen." /> : null}
      </Dialog>
      {rueckfrage}
    </>
  );
}
