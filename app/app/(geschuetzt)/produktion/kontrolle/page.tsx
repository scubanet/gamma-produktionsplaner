"use client";

// Tägliche Kontrolle (Wunsch Dominik 19.12.2026): eine feste Prüfung über alle kommenden Anlässe, damit nichts vergessen,
// verpasst oder zu wenig produziert wird. Rechnet bei jedem Laden neu (View kontrolle_heute); die App zeigt nur an.
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button, DataTable, EmptyState, Notice, Skeleton, StatusPill } from "@/lib/planer";
import { supabase } from "@/lib/supabase";
import { formatDatum, formatZahl } from "@/lib/format";
import { fehlerText } from "@/lib/fehler";
import { tagKurz } from "@/lib/tagesliste";
import { istProduktion, pill, sortieren, zaehlen, zaehlText, ziel, type KontrollHinweis, type KontrollTag } from "@/lib/kontrolle";

async function laden(): Promise<{ liste: KontrollHinweis[]; tage: KontrollTag[] }> {
  const [hinweise, tage] = await Promise.all([
    supabase.from("kontrolle_heute").select("*"),
    supabase.from("kontrolle_tage_heute").select("*").order("tag").order("posten"),
  ]);
  if (hinweise.error) throw hinweise.error;
  if (tage.error) throw tage.error;
  return { liste: sortieren(hinweise.data ?? []), tage: tage.data ?? [] };
}

/** Was pro spätestem Produktionstag noch nicht eingeplant ist, getrennt nach Küche und Patisserie. */
function Tage({ tage }: { tage: KontrollTag[] }) {
  return (
    <section aria-labelledby="kontrolle-tage">
      <h2 className="pl-section-title" id="kontrolle-tage">Noch nicht eingeplant, pro Tag</h2>
      <DataTable
        columns={[
          { key: "tag", label: "Spätestens" },
          { key: "posten", label: "Posten" },
          { key: "produkte", label: "Produkte", numeric: true },
          { key: "kg", label: "Menge", numeric: true },
          { key: "stueck", label: "Stück", numeric: true },
          { key: "herleitung", label: "Herleitung", detail: true },
        ]}
        rows={tage.map((t) => ({
          id: `${t.tag}|${t.posten}`,
          tag: t.tag ? tagKurz(t.tag) : "[Datum]",
          posten: t.posten,
          produkte: formatZahl(t.produkte ?? 0),
          kg: t.kg ? `${formatZahl(t.kg, 1)} kg` : "–",
          stueck: t.stueck ? formatZahl(t.stueck) : "–",
          herleitung: t.herleitung,
        }))}
      />
    </section>
  );
}

function Hinweis({ h }: { h: KontrollHinweis }) {
  const z = ziel(h);
  const bezuege = h.bezuege ?? [];
  return (
    <details className="pl-details pl-stand">
      <summary>
        <span className="pl-stand__kopf">
          <span className="pl-stand__titel">
            <span>{h.text ?? "[Hinweis]"}</span>
            <span className="pl-small pl-muted">
              {[h.anlass, h.datum ? formatDatum(h.datum) : "ohne Datum", h.spaetestens ? `spätestens ${formatDatum(h.spaetestens)}` : null].filter(Boolean).join(" · ")}
            </span>
          </span>
          <span className="pl-small">
            {h.anzahl ?? 0} {istProduktion(h) ? ((h.anzahl ?? 0) === 1 ? "Produkt" : "Produkte") : (h.anzahl ?? 0) === 1 ? "Stelle" : "Stellen"}
            {bezuege.length ? <span className="pl-muted pl-stand__nicht">{bezuege.slice(0, 2).join("; ")}{bezuege.length > 2 ? " …" : ""}</span> : null}
          </span>
          <span className="pl-stand__zahlen">
            <StatusPill status={pill(h.farbe)}>{h.farbe === "rot" ? "Rot" : "Gelb"}</StatusPill>
          </span>
        </span>
      </summary>
      <div className="pl-stand__inhalt">
        {bezuege.length ? (
          <ul className="pl-small">
            {bezuege.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        ) : null}
        {h.herleitung ? <p className="pl-small pl-muted">Herleitung: {h.herleitung}</p> : null}
        {z ? (
          <p className="pl-small pl-print-hide">
            <a href={z.href}>{z.label}</a>
          </p>
        ) : null}
      </div>
    </details>
  );
}

export default function Kontrolle() {
  const [liste, setListe] = useState<KontrollHinweis[] | null>(null);
  const [tage, setTage] = useState<KontrollTag[]>([]);
  const [fehler, setFehler] = useState<string | null>(null);

  const neuLaden = useCallback(() => {
    laden().then(
      (l) => {
        setFehler(null);
        setListe(l.liste);
        setTage(l.tage);
      },
      (e: Error) => setFehler(fehlerText(e)),
    );
  }, []);
  useEffect(neuLaden, [neuLaden]);

  const zahlen = useMemo(() => zaehlen(liste ?? []), [liste]);
  const produktion = (liste ?? []).filter(istProduktion);
  const anlaesse = (liste ?? []).filter((h) => !istProduktion(h));

  return (
    <>
      <header className="pl-head">
        <div>
          <div className="pl-crumb">
            <a href="/produktion/">Produktion</a>
          </div>
          <h1 className="pl-h1">Kontrolle</h1>
        </div>
        <div className="pl-actions pl-print-hide">
          <Button onClick={neuLaden}>Neu laden</Button>
          <Button icon="print" onClick={() => window.print()} disabled={!liste}>Drucken / PDF</Button>
        </div>
      </header>

      <p className="pl-lead">
        Prüft bei jedem Öffnen alle kommenden Anlässe: wo noch Menge fehlt und der späteste Produktionstag naht oder vorbei ist,
        was zu spät eingeplant ist, was nach dem Anlass noch nicht abgeschlossen ist und welchen Anlässen in den nächsten 3 Wochen noch Angaben fehlen. Rot heisst heute handeln, gelb heisst prüfen. Nichts wird gesperrt.
      </p>

      {fehler ? <Notice role="alert" title="Kontrolle nicht geladen">{fehler}</Notice> : null}
      {!liste && !fehler ? <Skeleton variant="zeile" rows={6} label="Kontrolle wird gerechnet" /> : null}
      {liste ? <p className="pl-small" role="status">{zaehlText(zahlen)}</p> : null}
      {liste && !liste.length ? (
        <EmptyState title="Nichts übersehen" text="Für alle kommenden Anlässe fehlt nichts, das heute oder in den nächsten 5 Werktagen produziert werden muss, und die Anlässe der nächsten 3 Wochen sind vollständig." />
      ) : null}

      {tage.length ? <Tage tage={tage} /> : null}

      {produktion.length ? (
        <section aria-labelledby="kontrolle-produktion">
          <h2 className="pl-section-title" id="kontrolle-produktion">Produktion</h2>
          {produktion.map((h) => (
            <Hinweis key={`${h.code}|${h.anlass_id}`} h={h} />
          ))}
        </section>
      ) : null}

      {anlaesse.length ? (
        <section aria-labelledby="kontrolle-anlaesse">
          <h2 className="pl-section-title" id="kontrolle-anlaesse">Anlässe</h2>
          {anlaesse.map((h) => (
            <Hinweis key={`${h.code}|${h.anlass_id}`} h={h} />
          ))}
        </section>
      ) : null}

      {liste?.length ? (
        <p className="pl-small">
          Mengen und Zeitfenster kommen aus der Vorausplanung (Bedarf minus Lager, erstes Event zuerst). Spätestens = Anlass minus Vorlauf, auf den Werktag davor; fährt die Ware früher ab, der Werktag vor der Abfahrt.
          Als eingeplant zählt ein offener Termin auf «Heute» oder Lagerproduktion bis zum spätesten Tag, wenn die Menge reicht (der zeitlich erste Bedarf zuerst). Am Anlasstag selbst bleibt es gelb, weil manches bewusst im letzten Moment produziert wird.
          Vollständigkeit: bestätigte Anlässe mit erstem Service in den nächsten 21 Tagen und Anlässe ohne Datum.
        </p>
      ) : null}
    </>
  );
}
