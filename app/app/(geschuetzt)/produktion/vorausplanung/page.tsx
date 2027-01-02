"use client";

// Vorausplanung (Wunsch Dominik 19.12.2026): pro Produkt über alle kommenden Anlässe, was noch zu produzieren ist und was
// heute schon produziert werden kann, mit Zeitfenster aus Haltbarkeit und Vorlauf. Zahlen und Herleitung aus den Views
// vorausplanung_uebersicht und vorausplanung_bedarf, Gerichte aus vorausplanung_gericht. «Einplanen» legt einen Termin
// (produktion_termin) an wie in «Heute», Stand und Küchenpass.
import { PatisserieHinweis, usePatisserie } from "@/components/Patisserie";
import { ohnePatisserie } from "@/lib/patisserie";
import { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import { Button, EmptyState, Notice, SegmentedControl, Select, Skeleton, StatusPill, TextField } from "@/lib/planer";
import { supabase } from "@/lib/supabase";
import { merken, useGemerkt } from "@/lib/zwischenspeicher";
import { alleSeiten } from "@/lib/seiten";
import { formatDatum, formatMengeLesbar } from "@/lib/format";
import { fehlerText } from "@/lib/fehler";
import { heuteSchweiz } from "@/lib/lager";
import { useStufe } from "@/components/Anmeldung";
import { darf } from "@/lib/stufe";
import { EinplanenDialog } from "@/components/kueche/EinplanenDialog";
import type { TeilHerkunft } from "@/lib/teilproduktion";
import {
  anlassOptionen, bedarfSchluessel, bedarfTitel, einplanbar, einplanenMenge, einplanenTag, ersterEinplanbarer, fensterText, geplantKlasse, geplantNach, gerichteGesucht, gerichteKurz,
  gerichteNach, gerichteVon, knappText, nachProdukt, produktSchluessel, produkteFuer, SORTIERUNGEN, sortierungLesen, tagText, vorausSortieren, vorausSuchen, zaehlen, zustandText,
  type Auswahl, type Geplant, type Sortierung, type VorausBedarf, type VorausGeplant, type VorausGericht, type VorausProdukt,
} from "@/lib/vorausplanung";

const anlassAusAdresse = () => (typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("anlass"));

const SORTIERUNG_SPEICHER = "gamma.vorausplanung.sortierung";
const sortierungGemerkt = (): Sortierung => {
  try {
    return sortierungLesen(window.localStorage.getItem(SORTIERUNG_SPEICHER));
  } catch {
    return "dringend";
  }
};

type Daten = { produkte: VorausProdukt[]; bedarfe: VorausBedarf[]; gerichte: Map<string, string[]>; geplant: Geplant };

/** Wofür der Dialog «Einplanen» offen ist: Komponente und Herkunft (Welle bzw. Kleinanlass) des Bedarfs. */
type Ziel = { b: VorausBedarf; produkt: string; komponenteId: string; einheit: string | null; h: TeilHerkunft };

/**
 * Komponente und Herkunft eines Bedarfs suchen: Wellen-Anlass über den Service (bedarf_service_welle: Saison und Welle),
 * Kleinanlass über die Produktionsliste. Hat ein Produkt mehrere Komponenten, gilt die erste mit Bedarf.
 */
async function zielSuchen(b: VorausBedarf, produkt: string): Promise<Ziel | string> {
  const k = await supabase.from("komponente").select("id").eq("produkt_id", b.produkt_id!).limit(50);
  if (k.error) return fehlerText(k.error);
  const ids = (k.data ?? []).map((x) => x.id);
  if (!ids.length) return "Keine Komponente zu diesem Produkt gefunden.";
  if (b.produktion === "wellen" && b.service_id) {
    const r = await supabase.from("bedarf_service_welle").select("komponente_id, saison_id, welle_nr, einheit_total").eq("service_id", b.service_id).in("komponente_id", ids).limit(1);
    if (r.error) return fehlerText(r.error);
    const z = r.data?.[0];
    if (!z?.komponente_id || !z.saison_id || z.welle_nr === null) return "Für diesen Service ist keine Welle zugeteilt (Systemzuteilung prüfen).";
    return { b, produkt, komponenteId: z.komponente_id, einheit: z.einheit_total, h: { art: "welle", saisonId: z.saison_id, welle: z.welle_nr } };
  }
  const r = await supabase.from("produktionsliste_anlass").select("komponente_id, einheit_total").eq("anlass_id", b.anlass_id!).in("komponente_id", ids).limit(1);
  if (r.error) return fehlerText(r.error);
  const z = r.data?.[0];
  if (!z?.komponente_id) return "Diese Komponente steht nicht in der Produktionsliste des Anlasses.";
  return { b, produkt, komponenteId: z.komponente_id, einheit: z.einheit_total, h: { art: "anlass", anlassId: b.anlass_id!, anlass: b.anlass ?? "" } };
}

/** So kommt es aus der Datenbank; gemerkt wird diese Form, weil «geplant» Funktionen enthält. */
type Roh = { produkte: VorausProdukt[]; bedarfe: VorausBedarf[]; gerichte: VorausGericht[]; geplant: VorausGeplant[] };
const aufbereiten = (r: Roh): Daten => ({ ...r, gerichte: gerichteNach(r.gerichte), geplant: geplantNach(r.geplant) });

async function laden(): Promise<Roh> {
  const [p, b, g, e] = await Promise.all([
    alleSeiten<VorausProdukt>((von, bis) => supabase.from("vorausplanung_uebersicht").select("*").order("produkt_id").order("gruppe").range(von, bis)),
    alleSeiten<VorausBedarf>((von, bis) =>
      supabase.from("vorausplanung_bedarf").select("*").order("produkt_id").order("gruppe").order("datum").order("anlass_id").order("service_id").range(von, bis),
    ),
    alleSeiten<VorausGericht>((von, bis) =>
      supabase.from("vorausplanung_gericht").select("*").order("produkt_id").order("anlass_id").order("service_id").range(von, bis),
    ),
    alleSeiten<VorausGeplant>((von, bis) =>
      supabase.from("vorausplanung_geplant_heute").select("*").order("produkt_id").order("gruppe").order("anlass_id").order("service_id").range(von, bis),
    ),
  ]);
  return { produkte: p, bedarfe: b, gerichte: g, geplant: e };
}

const menge = (n: number | null, einheit: string | null) => formatMengeLesbar(n, einheit);

/** Schild «eingeplant» bzw. «teilweise eingeplant» mit Menge. */
function GeplantPill({ stand, geplant, offen, einheit, am }: { stand: string | null; geplant: number | null; offen: number | null; einheit: string | null; am?: string | null }) {
  if (stand === "eingeplant") return <StatusPill status="ok">{am ? `Eingeplant am ${tagText(am)}` : "Eingeplant"}</StatusPill>;
  return <StatusPill status="warn">{`Teilweise eingeplant: ${menge(geplant, einheit)}, offen ${menge(offen, einheit)}`}</StatusPill>;
}

/** Kopfzeile rechts: was jetzt bzw. später zu produzieren ist. */
function Fenster({ p, heute }: { p: VorausProdukt; heute: string }) {
  if (p.zustand === "jetzt") {
    const knapp = knappText(p.jetzt_spaetestens, heute);
    return (
      <span className="pl-stand__zahlen">
        <span>
          Jetzt {menge(p.menge_jetzt, p.einheit)} für Bedarfe bis {formatDatum(p.jetzt_bis)}
        </span>
        <span className="pl-small pl-stand__nicht">{knapp ? `Produzieren ${knapp}` : `spätestens ${tagText(p.jetzt_spaetestens)}`}</span>
        {p.menge_spaeter ? (
          <span className="pl-small pl-muted pl-stand__nicht">
            später {menge(p.menge_spaeter, p.einheit)} ab {tagText(p.spaeter_ab)}
          </span>
        ) : null}
      </span>
    );
  }
  if (p.zustand === "spaeter") {
    return (
      <span className="pl-stand__zahlen">
        <span>
          {menge(p.menge_spaeter, p.einheit)} ab {tagText(p.spaeter_ab)}
        </span>
        <span className="pl-small pl-stand__nicht">spätestens {tagText(p.spaeter_spaetestens)}</span>
      </span>
    );
  }
  const z = zustandText(p.zustand);
  return (
    <span className="pl-stand__zahlen">
      <StatusPill status={z.pill}>{z.text}</StatusPill>
    </span>
  );
}

export default function Vorausplanung() {
  const [daten, setDaten] = useState<Daten | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  // Aus der Kontrolle: ?anlass=… zeigt alle Produkte dieses Anlasses
  const [auswahl, setAuswahl] = useState<Auswahl>(() => (anlassAusAdresse() ? "alle" : "jetzt"));
  const [anlassId, setAnlassId] = useState(() => anlassAusAdresse() ?? "");
  // Gesucht wird in allen Auswahlen, sonst fehlt ein Produkt, das gerade «Später» oder «Gedeckt» ist. Während der Suche
  // gilt deshalb eine eigene Auswahl (Vorgabe «Alle»); ohne Suchtext ist wieder die vorherige da.
  const [suche, setSuche] = useState("");
  const [suchAuswahl, setSuchAuswahl] = useState<Auswahl>("alle");
  const gesucht = useDeferredValue(suche).trim();
  const gilt = gesucht ? suchAuswahl : auswahl;
  const [sortierung, setSortierung] = useState<Sortierung>(sortierungGemerkt);
  const [offen, setOffen] = useState<Set<string>>(new Set());
  const heute = heuteSchweiz();
  const planen = darf(useStufe(), "planen");
  const [ziel, setZiel] = useState<Ziel | null>(null);
  const [sucht, setSucht] = useState<string | null>(null);
  const [zielFehler, setZielFehler] = useState<string | null>(null);

  async function einplanen(b: VorausBedarf, produkt: string) {
    const k = bedarfSchluessel(b);
    if (sucht) return;
    setSucht(k);
    setZielFehler(null);
    const z = await zielSuchen(b, produkt).catch((e: Error) => fehlerText(e));
    setSucht(null);
    if (typeof z === "string") return setZielFehler(`${produkt}: ${z}`);
    setZiel(z);
  }

  /** Knopf «Einplanen»; im Kopf der Zeile ohne Auf- und Zuklappen. */
  const knopf = (b: VorausBedarf | null, produkt: string, wofuer: string) =>
    planen && b ? (
      <span className="pl-print-hide" onClick={(e) => e.preventDefault()}>
        <Button onClick={() => einplanen(b, produkt)} disabled={!!sucht} ariaLabel={`${produkt} einplanen${wofuer}`}>
          {sucht === bedarfSchluessel(b) ? "Sucht …" : "Einplanen"}
        </Button>
      </span>
    ) : null;

  const neuLaden = useCallback(() => {
    merken("produktion.vorausplanung", laden()).then(
      (d) => {
        setFehler(null);
        setDaten(aufbereiten(d));
      },
      (e: Error) => setFehler(fehlerText(e)),
    );
  }, []);
  useGemerkt<Roh>("produktion.vorausplanung", (g) => setDaten((alt) => alt ?? aufbereiten(g)));
  useEffect(neuLaden, [neuLaden]);

  // Patisserie ausgeblendet (Knopf in der Kopfzeile): Produkte der Patisserie weglassen; Mengen rechnet weiter die Datenbank.
  const pat = usePatisserie();
  const produkte = useMemo(() => ohnePatisserie(daten?.produkte ?? [], pat.zeigen, (p) => pat.produkt(p.produkt_id)), [daten, pat]);
  const bedarfListe = useMemo(() => ohnePatisserie(daten?.bedarfe ?? [], pat.zeigen, (b) => pat.produkt(b.produkt_id)), [daten, pat]);
  const bedarfe = useMemo(() => nachProdukt(bedarfListe), [bedarfListe]);
  const anlaesse = useMemo(() => anlassOptionen(bedarfListe), [bedarfListe]);
  const suchenIn = useCallback(
    (ps: VorausProdukt[], nach: Map<string, VorausBedarf[]>) =>
      vorausSuchen(ps, gesucht, (p) => gerichteVon((nach.get(produktSchluessel(p)) ?? []).filter((b) => !anlassId || b.anlass_id === anlassId), daten?.gerichte ?? new Map())),
    [gesucht, anlassId, daten],
  );
  const zahlen = useMemo(() => zaehlen(gesucht ? suchenIn(produkteFuer(produkte, "alle", anlassId, bedarfe), bedarfe) : produkte), [gesucht, suchenIn, produkte, anlassId, bedarfe]);
  const liste = useMemo(
    () => (daten ? vorausSortieren(suchenIn(produkteFuer(produkte, gilt, anlassId, bedarfe), bedarfe), sortierung) : []),
    [daten, produkte, gilt, anlassId, bedarfe, suchenIn, sortierung],
  );
  const farben = useMemo(() => {
    const staende = liste.map((p) => daten?.geplant.produkt(p)?.produkt_stand);
    return { ganz: staende.filter((s) => s === "eingeplant").length, teil: staende.filter((s) => s === "teilweise").length };
  }, [liste, daten]);
  const weg = useMemo(() => {
    if (!daten || pat.zeigen) return 0;
    const alle = nachProdukt(daten.bedarfe);
    return suchenIn(produkteFuer(daten.produkte, gilt, anlassId, alle), alle).length - liste.length;
  }, [daten, pat.zeigen, gilt, anlassId, liste, suchenIn]);

  return (
    <>
      <header className="pl-head">
        <div>
          <div className="pl-crumb">
            <a href="/produktion/">Produktion</a>
          </div>
          <h1 className="pl-h1">Vorausplanung</h1>
        </div>
        <div className="pl-actions pl-print-hide">
          <Button onClick={neuLaden}>Neu laden</Button>
          <Button icon="print" onClick={() => window.print()} disabled={!daten}>Drucken / PDF</Button>
        </div>
      </header>

      <p className="pl-lead">
        Pro Produkt über alle kommenden Anlässe: was noch fehlt, nach Abzug des Lagers, und ab wann es dank Haltbarkeit
        frühestens und bis wann es spätestens produziert werden muss. «Jetzt produzierbar» hält bis zum Anlass, auch wenn er erst in Wochen ist.
      </p>

      <div className="pl-filter pl-print-hide">
        <SegmentedControl
          label="Auswahl"
          value={gilt}
          onChange={(v) => (gesucht ? setSuchAuswahl : setAuswahl)(v as Auswahl)}
          options={[
            { value: "jetzt", label: `Jetzt produzierbar (${zahlen.jetzt})` },
            { value: "spaeter", label: `Später (${zahlen.spaeter})` },
            { value: "gedeckt", label: `Gedeckt (${zahlen.gedeckt})` },
            { value: "alle", label: gesucht ? `Alle (${zahlen.alle})` : "Alle" },
          ]}
        />
        <div className="pl-filter__zeile">
          <TextField
            id="voraus-suche"
            type="search"
            label="Produkt suchen"
            value={suche}
            onChange={(e) => {
              const text = (e as { target: HTMLInputElement }).target.value;
              setSuche(text);
              if (!text.trim()) setSuchAuswahl("alle");
            }}
            placeholder="Name, Kategorie oder Gericht"
          />
          <Select id="voraus-anlass" label="Anlass" value={anlassId} onChange={setAnlassId} options={[{ value: "", label: "Alle Anlässe" }, ...anlaesse]} />
          <Select
            id="voraus-sortierung"
            label="Sortieren nach"
            value={sortierung}
            onChange={(v) => {
              const w = sortierungLesen(v);
              setSortierung(w);
              try {
                window.localStorage.setItem(SORTIERUNG_SPEICHER, w);
              } catch {
                // Ohne Speicher gilt die Wahl bis zum Neuladen.
              }
            }}
            options={SORTIERUNGEN}
          />
        </div>
      </div>

      <PatisserieHinweis anzahl={weg} was={["Produkt", "Produkte"]} />
      {fehler ? <Notice role="alert" title="Vorausplanung nicht geladen">{fehler}</Notice> : null}
      {zielFehler ? <Notice role="alert" title="Einplanen nicht möglich">{zielFehler}</Notice> : null}
      {!daten && !fehler ? <Skeleton variant="zeile" rows={8} label="Vorausplanung wird gerechnet" /> : null}
      {daten && !liste.length && gesucht ? (
        <EmptyState
          title={`Nichts gefunden für «${gesucht}»`}
          text="Gesucht wird in Name, Produktnummer, Kategorie und Gericht. Lagerware, Zukauf und was erst vor Ort entsteht, stehen nicht in der Vorausplanung."
          actionLabel="Suche und Filter zurücksetzen"
          onAction={() => {
            setSuche("");
            setSuchAuswahl("alle");
            setAnlassId("");
          }}
        />
      ) : null}
      {daten && !liste.length && !gesucht ? (
        <EmptyState
          title={auswahl === "jetzt" ? "Heute ist nichts vorauszuproduzieren" : "Keine Produkte in dieser Auswahl"}
          text="Sobald ein bestätigter Anlass Produkte braucht, die nicht im Lager sind, stehen sie hier."
        />
      ) : null}

      {liste.length ? (
        <p className="pl-small">
          <StatusPill status="ok">{`Eingeplant (${farben.ganz})`}</StatusPill> <StatusPill status="warn">{`Teilweise eingeplant (${farben.teil})`}</StatusPill>{" "}
          Ohne Farbe: noch nicht eingeplant.
        </p>
      ) : null}

      {liste.map((p) => {
        const k = produktSchluessel(p);
        const g = daten!.geplant.produkt(p);
        const zeilen = (bedarfe.get(k) ?? []).filter((b) => !anlassId || b.anlass_id === anlassId);
        const gerichte = gerichteGesucht(gerichteVon(zeilen, daten!.gerichte), gesucht);
        const erster = ersterEinplanbarer(zeilen, (b) => daten!.geplant.bedarf(b)?.stand === "eingeplant");
        return (
          <details
            key={k}
            className={`pl-details pl-stand${geplantKlasse(g?.produkt_stand)}`}
            open={offen.has(k)}
            onToggle={(e) => {
              const auf = (e.currentTarget as HTMLDetailsElement).open;
              setOffen((m) => {
                const n = new Set(m);
                if (auf) n.add(k);
                else n.delete(k);
                return n;
              });
            }}
          >
            <summary>
              <span className="pl-stand__kopf" title={p.herleitung ? `Herleitung: ${p.herleitung}` : undefined}>
                <span className="pl-stand__titel">
                  <span>{p.produkt ?? "[Produkt]"}</span>
                  <span className="pl-small pl-muted">
                    {[p.kategorie, p.haltbarkeit_tage ? `${p.haltbarkeit_tage} Tage haltbar` : "[Haltbarkeit]", p.eingeplant_am ? `eingeplant am ${tagText(p.eingeplant_am)}` : null]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                  {g ? (
                    <span>
                      <GeplantPill stand={g.produkt_stand} geplant={g.produkt_menge_geplant} offen={g.produkt_menge_offen} einheit={g.einheit} />
                    </span>
                  ) : null}
                  {gerichte.length ? (
                    <span className="pl-small pl-muted" title={gerichte.join(" · ")}>
                      Für: {gerichteKurz(gerichte)}
                    </span>
                  ) : null}
                </span>
                <span className="pl-small">
                  Bedarf {menge(p.menge_bedarf, p.einheit)} · {p.menge_im_lager ? `im Lager ${menge(p.menge_im_lager, p.einheit)}` : "nichts im Lager"} · fehlt {menge(p.menge_fehlt, p.einheit)}
                  <span className="pl-muted pl-stand__nicht">{p.anlaesse}</span>
                </span>
                <Fenster p={p} heute={heute} />
              </span>
              {knopf(erster, p.produkt ?? "[Produkt]", erster ? ` für ${bedarfTitel(erster)} am ${tagText(erster.datum)}` : "")}
            </summary>

            <div className="pl-stand__inhalt">
              {p.herleitung ? <p className="pl-small pl-muted">Herleitung: {p.herleitung}</p> : null}
              {p.ohne_werktag ? (
                <p className="pl-small">Hinweis: Für mindestens einen Bedarf passt kein Werktag zwischen frühestens und spätestens (kurze Haltbarkeit über das Wochenende). Am Anlasstag oder am Wochenende produzieren.</p>
              ) : null}
              {zeilen.map((b) => {
                const z = zustandText(b.zustand);
                const bg = daten!.geplant.bedarf(b);
                const offenesFenster = b.zustand === "jetzt" || b.zustand === "spaeter";
                const fuer = daten!.gerichte.get(bedarfSchluessel(b)) ?? [];
                return (
                  <div key={`${b.anlass_id}|${b.service_id}`} className={`pl-list-row${geplantKlasse(bg?.stand)}`} title={b.herleitung ? `Herleitung: ${[b.herleitung, bg?.herleitung].filter(Boolean).join("; ")}` : undefined}>
                    <span className="pl-list-row__titel">
                      {tagText(b.datum)} · {bedarfTitel(b)}
                      <br />
                      <span className="pl-small">
                        {[
                          `Bedarf ${menge(b.menge_bedarf, b.einheit)}`,
                          b.menge_gepackt ? `gepackt ${menge(b.menge_gepackt, b.einheit)}` : null,
                          b.menge_aus_lager ? `aus dem Lager ${menge(b.menge_aus_lager, b.einheit)}` : null,
                          b.menge_fehlt ? `fehlt ${menge(b.menge_fehlt, b.einheit)}` : null,
                          b.frisch ? "von Hand frisch" : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                      {fuer.length ? (
                        <>
                          <br />
                          <span className="pl-small">Für: {fuer.join(" · ")}</span>
                        </>
                      ) : null}
                      {offenesFenster ? (
                        <>
                          <br />
                          <span className="pl-small pl-muted">
                            Produzieren {fensterText(b, heute)}
                          </span>
                        </>
                      ) : null}
                    </span>
                    <span className="pl-actions">
                      {bg ? (
                        <GeplantPill stand={bg.stand} geplant={bg.menge_geplant} offen={bg.menge_offen} einheit={bg.einheit} am={bg.geplant_am} />
                      ) : (
                        <StatusPill status={z.pill}>{z.text}</StatusPill>
                      )}
                      {einplanbar(b) ? knopf(b, p.produkt ?? "[Produkt]", ` für ${bedarfTitel(b)} am ${tagText(b.datum)}`) : null}
                    </span>
                  </div>
                );
              })}
            </div>
          </details>
        );
      })}

      {daten && liste.length ? (
        <p className="pl-small">
          Gezählt werden bestätigte Anlässe ab heute und Produkte mit Systemzuteilung; Lagerware, Zukauf und was erst vor Ort entsteht, fehlen.
          Das Lager ist nicht pro Anlass reserviert: der zeitlich erste Bedarf bekommt den Bestand zuerst (etikettierte Beutel, am Bedarfstag noch haltbar).
          Frühestens = Bedarfstag minus Haltbarkeit (Wochenende auf Montag), spätestens = Bedarfstag minus Vorlauf des Anlasses, auf den Werktag davor.
          Gesamtmenge beim Sortieren = Bedarf über alle kommenden Anlässe, kg und Liter zuerst, danach Stück.
          Ändert sich die Haltbarkeit in der Systemzuteilung, stimmt die Liste beim nächsten Laden. «Einplanen» legt die fehlende Menge auf einen Tag, immer ans Lager (Vorschlag: nächster Werktag, nicht vor frühestens); sie erscheint dann an diesem Tag in «Heute». Der Knopf in der Produktzeile nimmt den nächsten Bedarf, der noch nicht eingeplant ist.
          Grün = für alle Bedarfe eingeplant, gelb = erst ein Teil; geplante Mengen gehen wie das Lager an den ersten Bedarf zuerst.
        </p>
      ) : null}
      {ziel ? (
        <EinplanenDialog
          key={`${bedarfSchluessel(ziel.b)}|${ziel.komponenteId}`}
          herkunft={ziel.h}
          komponenteId={ziel.komponenteId}
          komponente={ziel.produkt}
          einheit={ziel.einheit}
          hinweis={`Für ${bedarfTitel(ziel.b)} am ${tagText(ziel.b.datum)}: fehlt ${formatMengeLesbar(ziel.b.menge_fehlt, ziel.einheit)}, produzieren ${fensterText(ziel.b, heute)}.`}
          vorschlag={{ tag: einplanenTag(ziel.b, heute), menge: einplanenMenge(ziel.b), bemerkung: "Vorausplanung" }}
          onClose={() => setZiel(null)}
          onGeaendert={neuLaden}
        />
      ) : null}
    </>
  );
}
