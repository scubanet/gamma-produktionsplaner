"use client";

// Vorausplanung (Wunsch Dominik 19.12.2026): pro Produkt über alle kommenden Anlässe, was noch zu produzieren ist und was
// heute schon produziert werden kann, mit Zeitfenster aus Haltbarkeit und Vorlauf. Zahlen und Herleitung aus den Views
// vorausplanung_uebersicht und vorausplanung_bedarf; eingeplant wird weiter über «Heute», Stand und Küchenpass.
import { PatisserieHinweis, usePatisserie } from "@/components/Patisserie";
import { ohnePatisserie } from "@/lib/patisserie";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button, EmptyState, Notice, SegmentedControl, Select, Skeleton, StatusPill } from "@/lib/planer";
import { supabase } from "@/lib/supabase";
import { alleSeiten } from "@/lib/seiten";
import { formatDatum, formatMengeLesbar } from "@/lib/format";
import { fehlerText } from "@/lib/fehler";
import { heuteSchweiz } from "@/lib/lager";
import {
  anlassOptionen, bedarfTitel, fensterText, knappText, nachProdukt, produktSchluessel, produkteFuer, tagText, zaehlen, zustandText,
  type Auswahl, type VorausBedarf, type VorausProdukt,
} from "@/lib/vorausplanung";

const anlassAusAdresse = () => (typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("anlass"));

type Daten = { produkte: VorausProdukt[]; bedarfe: VorausBedarf[] };

async function laden(): Promise<Daten> {
  const [p, b] = await Promise.all([
    alleSeiten<VorausProdukt>((von, bis) => supabase.from("vorausplanung_uebersicht").select("*").order("produkt_id").order("gruppe").range(von, bis)),
    alleSeiten<VorausBedarf>((von, bis) =>
      supabase.from("vorausplanung_bedarf").select("*").order("produkt_id").order("gruppe").order("datum").order("anlass_id").order("service_id").range(von, bis),
    ),
  ]);
  return { produkte: p, bedarfe: b };
}

const menge = (n: number | null, einheit: string | null) => formatMengeLesbar(n, einheit);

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
  const [offen, setOffen] = useState<Set<string>>(new Set());
  const heute = heuteSchweiz();

  const neuLaden = useCallback(() => {
    laden().then(
      (d) => {
        setFehler(null);
        setDaten(d);
      },
      (e: Error) => setFehler(fehlerText(e)),
    );
  }, []);
  useEffect(neuLaden, [neuLaden]);

  // Patisserie ausgeblendet (Knopf in der Kopfzeile): Produkte der Patisserie weglassen; Mengen rechnet weiter die Datenbank.
  const pat = usePatisserie();
  const produkte = useMemo(() => ohnePatisserie(daten?.produkte ?? [], pat.zeigen, (p) => pat.produkt(p.produkt_id)), [daten, pat]);
  const bedarfListe = useMemo(() => ohnePatisserie(daten?.bedarfe ?? [], pat.zeigen, (b) => pat.produkt(b.produkt_id)), [daten, pat]);
  const bedarfe = useMemo(() => nachProdukt(bedarfListe), [bedarfListe]);
  const zahlen = useMemo(() => zaehlen(produkte), [produkte]);
  const anlaesse = useMemo(() => anlassOptionen(bedarfListe), [bedarfListe]);
  const liste = useMemo(() => (daten ? produkteFuer(produkte, auswahl, anlassId, bedarfe) : []), [daten, produkte, auswahl, anlassId, bedarfe]);
  const weg = useMemo(
    () => (daten && !pat.zeigen ? produkteFuer(daten.produkte, auswahl, anlassId, nachProdukt(daten.bedarfe)).length - liste.length : 0),
    [daten, pat.zeigen, auswahl, anlassId, liste],
  );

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

      <div className="pl-actions pl-print-hide">
        <SegmentedControl
          label="Auswahl"
          value={auswahl}
          onChange={(v) => setAuswahl(v as Auswahl)}
          options={[
            { value: "jetzt", label: `Jetzt produzierbar (${zahlen.jetzt})` },
            { value: "spaeter", label: `Später (${zahlen.spaeter})` },
            { value: "gedeckt", label: `Gedeckt (${zahlen.gedeckt})` },
            { value: "alle", label: "Alle" },
          ]}
        />
        <Select label="Anlass" value={anlassId} onChange={setAnlassId} options={[{ value: "", label: "Alle Anlässe" }, ...anlaesse]} />
      </div>

      <PatisserieHinweis anzahl={weg} was={["Produkt", "Produkte"]} />
      {fehler ? <Notice role="alert" title="Vorausplanung nicht geladen">{fehler}</Notice> : null}
      {!daten && !fehler ? <Skeleton variant="zeile" rows={8} label="Vorausplanung wird gerechnet" /> : null}
      {daten && !liste.length ? (
        <EmptyState
          title={auswahl === "jetzt" ? "Heute ist nichts vorauszuproduzieren" : "Keine Produkte in dieser Auswahl"}
          text="Sobald ein bestätigter Anlass Produkte braucht, die nicht im Lager sind, stehen sie hier."
        />
      ) : null}

      {liste.map((p) => {
        const k = produktSchluessel(p);
        const zeilen = (bedarfe.get(k) ?? []).filter((b) => !anlassId || b.anlass_id === anlassId);
        return (
          <details
            key={k}
            className="pl-details pl-stand"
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
                </span>
                <span className="pl-small">
                  Bedarf {menge(p.menge_bedarf, p.einheit)} · {p.menge_im_lager ? `im Lager ${menge(p.menge_im_lager, p.einheit)}` : "nichts im Lager"} · fehlt {menge(p.menge_fehlt, p.einheit)}
                  <span className="pl-muted pl-stand__nicht">{p.anlaesse}</span>
                </span>
                <Fenster p={p} heute={heute} />
              </span>
            </summary>

            <div className="pl-stand__inhalt">
              {p.herleitung ? <p className="pl-small pl-muted">Herleitung: {p.herleitung}</p> : null}
              {p.ohne_werktag ? (
                <p className="pl-small">Hinweis: Für mindestens einen Bedarf passt kein Werktag zwischen frühestens und spätestens (kurze Haltbarkeit über das Wochenende). Am Anlasstag oder am Wochenende produzieren.</p>
              ) : null}
              {zeilen.map((b) => {
                const z = zustandText(b.zustand);
                const offenesFenster = b.zustand === "jetzt" || b.zustand === "spaeter";
                return (
                  <div key={`${b.anlass_id}|${b.service_id}`} className="pl-list-row" title={b.herleitung ? `Herleitung: ${b.herleitung}` : undefined}>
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
                      {offenesFenster ? (
                        <>
                          <br />
                          <span className="pl-small pl-muted">
                            Produzieren {fensterText(b, heute)}
                          </span>
                        </>
                      ) : null}
                    </span>
                    <StatusPill status={z.pill}>{z.text}</StatusPill>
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
          Ändert sich die Haltbarkeit in der Systemzuteilung, stimmt die Liste beim nächsten Laden. Eingeplant wird über «Stand» oder den Küchenpass.
        </p>
      ) : null}
    </>
  );
}
