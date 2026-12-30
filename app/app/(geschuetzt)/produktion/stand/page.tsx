"use client";

// Stand pro Anlass (Wunsch Dominik 10.12.2026): pro Anlass auf einen Blick, was produziert ist und was noch produziert
// werden muss. Zahlen und Herleitung aus den Views anlass_produktionsstand(_summe); abgehakt wird weiter im Küchenpass.
import { PatisserieHinweis, usePatisserie } from "@/components/Patisserie";
import { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import { Button, EmptyState, Notice, SegmentedControl, Select, Skeleton, StatusPill, TextField } from "@/lib/planer";
import { merken as standMerken, useGemerkt } from "@/lib/zwischenspeicher";
import { supabase } from "@/lib/supabase";
import { alleSeiten } from "@/lib/seiten";
import { formatDatum, formatMenge } from "@/lib/format";
import { fehlerText } from "@/lib/fehler";
import { wannText } from "@/lib/leitstand";
import { useStufe } from "@/components/Anmeldung";
import { darf } from "@/lib/stufe";
import { EinplanenDialog } from "@/components/kueche/EinplanenDialog";
import type { TeilHerkunft } from "@/lib/teilproduktion";
import {
  anlaesseFuer, anteile, eingeplantText, einplanenHerkunft, fertig, gerichteNach, gerichteText, gruppieren, haltbarkeitText, nachAnlass, nichtProduziertText, passHref, produktSuchen, SORTIERUNGEN, sortieren, sortierungLesen, standDetail, standKopf, summeOhne,
  type GerichtZeile, type Gruppe, type Sortierung, type StandSumme, type StandZeile,
} from "@/lib/anlass-stand";

const SORTIERUNG_SPEICHER = "gamma.stand.sortierung";
const GLIEDERUNG_SPEICHER = "gamma.stand.gliederung";
type Gliederung = "stand" | "liste";

const wert = (e: unknown) => (e as { target: HTMLInputElement }).target.value;

// Sortierung und Gliederung bleiben pro Gerät. Beim statischen Vorrendern gibt es kein window: dann gilt die Vorgabe.
function gemerkt(schluessel: string): string | null {
  try {
    return window.localStorage.getItem(schluessel);
  } catch {
    return null;
  }
}
function merken(schluessel: string, w: string) {
  try {
    window.localStorage.setItem(schluessel, w);
  } catch {
    // Ohne Speicher gilt die Wahl bis zum Neuladen.
  }
}

type Daten = { summen: StandSumme[]; zeilen: Map<string, StandZeile[]>; gerichte: Map<string, string[]> };

async function laden(): Promise<Daten> {
  const [s, z, g] = await Promise.all([
    supabase.from("anlass_produktionsstand_summe").select("*").order("datum"),
    alleSeiten<StandZeile>((von, bis) => supabase.from("anlass_produktionsstand").select("*").order("anlass_id").order("komponente_id").order("einheit").range(von, bis)),
    alleSeiten<GerichtZeile>((von, bis) => supabase.from("anlass_komponente_gericht").select("*").order("anlass_id").order("komponente_id").range(von, bis)),
  ]);
  if (s.error) throw s.error;
  return { summen: (s.data ?? []) as StandSumme[], zeilen: nachAnlass(z), gerichte: gerichteNach(g) };
}

const zeitraum = (s: StandSumme) => (s.datum_bis && s.datum_bis !== s.datum ? `${formatDatum(s.datum)}–${formatDatum(s.datum_bis)}` : formatDatum(s.datum));

/** Zweite Zeile einer Komponente: Kategorie, Menge, Wellen bzw. Produktionstag. */
function zeileText(z: StandZeile): string {
  return [
    z.kategorie,
    formatMenge(z.menge, z.einheit),
    z.wellen_text,
    z.stand === "produziert" && z.produziert_am && !z.wellen_text ? `produziert am ${formatDatum(z.produziert_am)}` : null,
    z.art === "offen" && (z.stand === "offen" || z.stand === "teilweise") ? "ohne Systemzuteilung" : null,
    eingeplantText(z, formatDatum),
  ]
    .filter(Boolean)
    .join(" · ");
}

function Balken({ s }: { s: StandSumme }) {
  const a = anteile(s);
  return (
    <span className="pl-anteil pl-stand__balken" role="img" aria-label={`${standKopf(s)}${standDetail(s) ? `, ${standDetail(s)}` : ""}`}>
      <span className="pl-anteil__teil pl-pill--ok" style={{ flexGrow: a.produziert }} />
      <span className="pl-anteil__teil pl-pill--info" style={{ flexGrow: a.teilweise }} />
      <span className="pl-anteil__teil pl-pill--neutral" style={{ flexGrow: a.offen }} />
    </span>
  );
}

export default function StandProAnlass() {
  const [daten, setDaten] = useState<Daten | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [auswahl, setAuswahl] = useState<"kommend" | "alle">("kommend");
  const stufe = useStufe();
  const planen = darf(stufe, "planen");
  // Zeile, für die der Dialog «Einplanen» offen ist (gleicher Dialog wie Küchenpass und «Heute»).
  const [einplanen, setEinplanen] = useState<{ z: StandZeile; h: TeilHerkunft } | null>(null);
  // Aufgeklappte Anlässe bleiben nach dem Neuladen offen.
  const [offen, setOffen] = useState<Set<string>>(new Set());

  const [sortierung, setSortierung] = useState<Sortierung>(() => sortierungLesen(gemerkt(SORTIERUNG_SPEICHER)));
  const [gliederung, setGliederung] = useState<Gliederung>(() => (gemerkt(GLIEDERUNG_SPEICHER) === "liste" ? "liste" : "stand"));
  const [suche, setSuche] = useState("");
  // Bei langen Listen bleibt das Tippen flüssig; die Treffer folgen kurz danach.
  const gesucht = useDeferredValue(suche).trim();
  // Während der Suche sind Anlässe mit Treffern offen; hier stehen die von Hand zugeklappten.
  const [zu, setZu] = useState<Set<string>>(new Set());

  const neuLaden = useCallback(() => {
    standMerken("produktion.stand", laden()).then(setDaten, (e: Error) => setFehler(fehlerText(e)));
  }, []);
  useGemerkt<Daten>("produktion.stand", (g) => setDaten((alt) => alt ?? g));
  useEffect(neuLaden, [neuLaden]);

  // Patisserie ausgeblendet (Knopf in der Kopfzeile): Zeilen weglassen und die Summe pro Anlass gleich wie die Datenbank neu zählen.
  const pat = usePatisserie();
  const sicht = useMemo(() => {
    if (!daten || pat.zeigen) return daten ? { ...daten, weg: 0 } : null;
    let weg = 0;
    const zeilen = new Map<string, StandZeile[]>();
    for (const [id, liste] of daten.zeilen) {
      const rest = liste.filter((z) => !pat.komponente(z.komponente_id));
      zeilen.set(id, rest);
    }
    const summen = daten.summen.map((x) => {
      const alle = daten.zeilen.get(x.anlass_id ?? "") ?? [];
      const rest = zeilen.get(x.anlass_id ?? "") ?? [];
      return summeOhne(x, rest, alle.length - rest.length);
    });
    for (const x of anlaesseFuer(summen, auswahl === "alle")) weg += (daten.zeilen.get(x.anlass_id ?? "")?.length ?? 0) - (zeilen.get(x.anlass_id ?? "")?.length ?? 0);
    return { summen, zeilen, weg };
  }, [daten, pat, auswahl]);
  const anlaesse = useMemo(() => (sicht ? anlaesseFuer(sicht.summen, auswahl === "alle") : []), [sicht, auswahl]);

  // Pro Anlass die gesuchten und sortierten Produkte; bei einer Suche nur Anlässe mit Treffern.
  const liste = useMemo(() => {
    if (!daten || !sicht) return [];
    return anlaesse
      .map((s) => ({ s, zeilen: sortieren(produktSuchen(sicht.zeilen.get(s.anlass_id!) ?? [], gesucht, daten.gerichte), sortierung, daten.gerichte) }))
      .filter((x) => !gesucht || x.zeilen.length > 0);
  }, [daten, sicht, anlaesse, gesucht, sortierung]);
  const treffer = liste.reduce((n, x) => n + x.zeilen.length, 0);

  const zeile = (z: StandZeile, s: StandSumme, g: Gruppe) => {
    const h = planen ? einplanenHerkunft(z, s) : null;
    const fuer = gerichteText(z, daten!.gerichte);
    return (
      <div key={`${z.komponente_id}|${z.einheit}`} className="pl-list-row" title={z.herleitung ? `Herleitung: ${z.herleitung}` : undefined}>
        <span className="pl-list-row__titel">
          {z.komponente ?? "[Komponente]"}
          {fuer ? (
            <>
              <br />
              <span className="pl-small">{fuer}</span>
            </>
          ) : null}
          <br />
          <span className="pl-small">{zeileText(z)}</span>
          {haltbarkeitText(z) ? (
            <>
              <br />
              <span className="pl-small pl-muted" title={z.haltbarkeit_herleitung ? `Haltbarkeit: ${z.haltbarkeit_herleitung}` : undefined}>
                {haltbarkeitText(z)}
              </span>
            </>
          ) : null}
          {h && gliederung === "liste" ? (
            <>
              <br />
              <StatusPill status={g.pill}>{g.titel}</StatusPill>
            </>
          ) : null}
        </span>
        {h ? (
          <span className="pl-print-hide">
            <Button onClick={() => setEinplanen({ z, h })} ariaLabel={`${z.komponente} auf einen Tag einplanen`}>Einplanen</Button>
          </span>
        ) : (
          <StatusPill status={g.pill}>{g.titel}</StatusPill>
        )}
      </div>
    );
  };

  return (
    <>
      <header className="pl-head">
        <div>
          <div className="pl-crumb">
            <a href="/produktion/">Produktion</a>
          </div>
          <h1 className="pl-h1">Stand pro Anlass</h1>
        </div>
        <div className="pl-actions pl-print-hide">
          <Button icon="print" onClick={() => window.print()} disabled={!daten}>Drucken / PDF</Button>
        </div>
      </header>

      <p className="pl-lead">Was pro Anlass schon produziert ist und was noch produziert werden muss. Abgehakt wird im Küchenpass; hier kommt der Stand zusammen.</p>

      <div className="pl-filter pl-print-hide">
        <SegmentedControl
          label="Anlässe"
          value={auswahl}
          onChange={(v) => setAuswahl(v as "kommend" | "alle")}
          options={[
            { value: "kommend", label: "Kommende" },
            { value: "alle", label: "Alle, auch durchgeführte" },
          ]}
        />
        <div className="pl-filter__zeile">
          <TextField
            id="stand-suche"
            type="search"
            label="Produkt suchen"
            value={suche}
            onChange={(e) => {
              setSuche(wert(e));
              setZu(new Set());
            }}
            placeholder="Name, Kategorie oder Gericht"
          />
          <Select
            id="stand-sortierung"
            label="Sortieren nach"
            value={sortierung}
            onChange={(v) => {
              const w = sortierungLesen(v);
              setSortierung(w);
              merken(SORTIERUNG_SPEICHER, w);
            }}
            options={SORTIERUNGEN}
          />
          <SegmentedControl
            label="Gliedern"
            value={gliederung}
            onChange={(v) => {
              const w: Gliederung = v === "liste" ? "liste" : "stand";
              setGliederung(w);
              merken(GLIEDERUNG_SPEICHER, w);
            }}
            options={[{ value: "stand", label: "Nach Stand" }, { value: "liste", label: "Eine Liste" }]}
          />
        </div>
      </div>

      <PatisserieHinweis anzahl={sicht?.weg ?? 0} was={["Komponente", "Komponenten"]} />
      {fehler ? <Notice role="alert" title="Stand nicht geladen">{fehler}</Notice> : null}

      {!daten && !fehler ? <Skeleton variant="zeile" rows={6} label="Stand wird geladen" /> : null}

      {daten && !anlaesse.length ? (
        <EmptyState title="Keine Anlässe mit Produktion" text="Sobald ein bestätigter Anlass Gerichte hat, steht er hier." />
      ) : null}

      {daten && gesucht && anlaesse.length ? (
        <p className="pl-small" role="status">
          {treffer
            ? `${treffer} Treffer für «${gesucht}» in ${liste.length} ${liste.length === 1 ? "Anlass" : "Anlässen"}. Balken und Zahlen gelten für den ganzen Anlass.`
            : `Kein Produkt für «${gesucht}»${auswahl === "kommend" ? " in den kommenden Anlässen" : ""}.`}
        </p>
      ) : null}

      {liste.map(({ s, zeilen }) => {
        const gruppen = gruppieren(zeilen);
        const nicht = nichtProduziertText(s);
        return (
          <details
            key={s.anlass_id}
            className="pl-details pl-stand"
            open={gesucht ? !zu.has(s.anlass_id!) : offen.has(s.anlass_id!)}
            onToggle={(e) => {
              const auf = (e.currentTarget as HTMLDetailsElement).open;
              (gesucht ? setZu : setOffen)((m) => {
                const n = new Set(m);
                if (gesucht ? !auf : auf) n.add(s.anlass_id!);
                else n.delete(s.anlass_id!);
                return n;
              });
            }}
          >
            <summary>
              <span className="pl-stand__kopf">
                <span className="pl-stand__titel">
                  <span>{s.anlass}</span>
                  <span className="pl-mono pl-small">{zeitraum(s)} · {wannText({ id: s.anlass_id!, name: s.anlass ?? "", datum: s.datum, datum_bis: s.datum_bis, saison_id: null, status: s.status ?? undefined })}</span>
                </span>
                <Balken s={s} />
                <span className="pl-stand__zahlen" title={s.herleitung ? `Herleitung: ${s.herleitung}` : undefined}>
                  {fertig(s) ? <StatusPill status="ok">{standKopf(s)}</StatusPill> : <span>{standKopf(s)}</span>}
                  {standDetail(s) ? <span className="pl-small"> · {standDetail(s)}</span> : null}
                  {nicht ? <span className="pl-small pl-muted pl-stand__nicht">{nicht}</span> : null}
                </span>
              </span>
            </summary>

            <div className="pl-stand__inhalt">
              <p className="pl-small">
                <a href={passHref(s)}>Im Küchenpass öffnen →</a>
                {s.produktion === "wellen" ? " · Produziert wird in den Wellen der Saison; ein Produkt gilt als produziert, wenn alle Wellen für diesen Anlass abgehakt sind." : null}
              </p>
              {s.herleitung ? <p className="pl-small pl-muted">Herleitung: {s.herleitung}</p> : null}
              {gliederung === "liste"
                ? zeilen.map((z) => {
                    const g = gruppen.find((x) => x.stand === z.stand);
                    return g ? zeile(z, s, g) : null;
                  })
                : gruppen.map((g) => (
                    <section key={g.stand}>
                      <h3 className="pl-section-title">
                        {g.titel} <span className="pl-mono pl-small">{g.zeilen.length}</span>
                      </h3>
                      {g.zeilen.map((z) => zeile(z, s, g))}
                    </section>
                  ))}
            </div>
          </details>
        );
      })}

      {einplanen ? (
        <EinplanenDialog
          key={`${einplanen.z.anlass_id}|${einplanen.z.komponente_id}|${einplanen.z.einheit}`}
          herkunft={einplanen.h}
          komponenteId={einplanen.z.komponente_id!}
          komponente={einplanen.z.komponente ?? "[Komponente]"}
          einheit={einplanen.z.einheit}
          onClose={() => setEinplanen(null)}
          onGeaendert={neuLaden}
        />
      ) : null}

      {daten && anlaesse.length ? (
        <p className="pl-small">
          Gezählt werden Komponenten (Produkte) pro Anlass. «Zu produzieren» sind produziert, teilweise und noch offen; Zukauf, Lagerware und was erst vor Ort entsteht, stehen separat. Unter jedem Produkt steht, für welche Gerichte es gebraucht wird, dazu Produktionssystem, Lagerung (TK, 0–2 °C, Economat) und Haltbarkeit aus der Systemzuteilung. «Einplanen» legt die fehlende Menge auf einen Tag, immer ans Lager; sie erscheint dann an diesem Tag in «Heute». Beim Spengler Cup, WEF und Snow Polo geht das erst mit Systemzuteilung (Welle).
        </p>
      ) : null}
    </>
  );
}
