"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button, Card, Checkbox, DataTable, EmptyState, Notice, Select, Skeleton, StatusPill, TextField } from "@/lib/planer";
import { supabase } from "@/lib/supabase";
import { alleSeiten } from "@/lib/seiten";
import { formatZahl } from "@/lib/format";
import { useStufe } from "@/components/Anmeldung";
import { darf } from "@/lib/stufe";
import { OHNE, fehlerText, filtern, herkunftText, preisText, type Filter, type PreisZeile } from "@/lib/preisliste";
import { ArtikelBearbeiten } from "@/components/einkauf/ArtikelBearbeiten";
import { Seitenzweck } from "@/components/Seitenzweck";

type Lieferant = { id: string; name: string };

/** Mehr Zeilen machen die Seite am iPad träge; die Suche grenzt ein. */
const MAX_ZEILEN = 200;

const wert = (e: unknown) => (e as { target: HTMLInputElement }).target.value;
const checked = (e: unknown) => (e as { target: HTMLInputElement }).target.checked;

async function laden(): Promise<{ zeilen: PreisZeile[]; lieferanten: Lieferant[] }> {
  const [zeilen, l] = await Promise.all([
    alleSeiten<PreisZeile>((von, bis) => supabase.from("preisliste").select("*").order("name").order("id").range(von, bis)),
    supabase.from("lieferant").select("id, name").order("name"),
  ]);
  if (l.error) throw l.error;
  return { zeilen, lieferanten: l.data ?? [] };
}

export default function Preisliste() {
  const planen = darf(useStufe(), "planen");
  const [daten, setDaten] = useState<{ zeilen: PreisZeile[]; lieferanten: Lieferant[] } | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [meldung, setMeldung] = useState("");
  // Lieferant aus der Adresse (?lieferant=…), z.B. von der Seite Lieferanten. Geschützte Seiten rendern erst nach der Anmeldung im Browser.
  const [filter, setFilter] = useState<Filter>(() => ({
    suche: "",
    lieferant: typeof window === "undefined" ? "" : new URLSearchParams(window.location.search).get("lieferant") ?? "",
    inaktive: false,
  }));
  const [bearbeiten, setBearbeiten] = useState<PreisZeile | null>(null);
  const [offen, setOffen] = useState(false);
  const meldungRef = useRef<HTMLParagraphElement>(null);
  const anfrage = useRef(0);

  const neuLaden = useCallback(() => {
    const nr = ++anfrage.current;
    return laden().then(
      (d) => {
        if (nr === anfrage.current) setDaten(d);
      },
      (e: Error) => {
        if (nr === anfrage.current) setFehler(`Preisliste nicht geladen: ${fehlerText(e)}`);
      },
    );
  }, []);

  useEffect(() => {
    neuLaden();
  }, [neuLaden]);

  const treffer = useMemo(() => (daten ? filtern(daten.zeilen, filter) : []), [daten, filter]);
  const ohnePreis = treffer.filter((z) => z.preis_pro_einheit === null).length;

  const melden = (text: string) => {
    setFehler(null);
    setMeldung(text);
    requestAnimationFrame(() => meldungRef.current?.focus());
  };

  function oeffnen(z: PreisZeile | null) {
    setBearbeiten(z);
    setOffen(true);
  }

  const lieferantOptionen = (daten?.lieferanten ?? []).map((l) => ({ value: l.id, label: l.name }));
  const gezeigt = treffer.slice(0, MAX_ZEILEN);

  return (
    <>
      <header className="pl-head">
        <div>
          <div className="pl-crumb">
            <a href="/einkauf/">Einkauf</a>
          </div>
          <h1 className="pl-h1">Preisliste</h1>
          <Seitenzweck seite="/einkauf/preisliste/" />
        </div>
        {planen ? (
          <div className="pl-actions">
            <Button variant="primary" onClick={() => oeffnen(null)}>Artikel erfassen</Button>
          </div>
        ) : null}
      </header>

      {fehler ? <Notice role="alert" title="Fehler">{fehler}</Notice> : null}
      <p className="pl-small" role="status" tabIndex={-1} ref={meldungRef}>{meldung}</p>

      <Card title="Artikel suchen">
        <div className="pl-grid-3">
          <TextField id="pl-suche" type="search" label="Artikel, Artikelnummer oder Lieferant" value={filter.suche} onChange={(e) => setFilter({ ...filter, suche: wert(e) })} />
          <Select
            id="pl-lieferant"
            label="Lieferant"
            value={filter.lieferant}
            onChange={(v) => setFilter({ ...filter, lieferant: v })}
            options={[{ value: "", label: "Alle Lieferanten" }, ...lieferantOptionen, { value: OHNE, label: "[ohne Lieferant]" }]}
          />
          <Checkbox label="auch inaktive Artikel zeigen" checked={filter.inaktive} onChange={(e) => setFilter({ ...filter, inaktive: checked(e) })} />
        </div>
      </Card>

      <Card
        title="Artikel"
        meta={
          daten
            ? `${formatZahl(treffer.length)} Artikel${ohnePreis ? `, ${formatZahl(ohnePreis)} ohne Preis` : ""}. Ein neuer Preis ersetzt den alten nicht, er kommt mit Datum dazu; Kalkulationen rechnen mit dem jüngsten.`
            : undefined
        }
      >
        {daten ? (
          treffer.length ? (
            <>
              <DataTable
                columns={[
                  { key: "name", label: "Artikel", subKey: "nummer" },
                  { key: "lieferant", label: "Lieferant" },
                  { key: "preis", label: "Preis", numeric: true, subKey: "herkunft" },
                  { key: "status", label: "Status", render: (r) => (r.aktiv ? null : <StatusPill status="neutral">inaktiv</StatusPill>) },
                  ...(planen
                    ? [{
                        key: "aktion",
                        label: <span className="pl-sr">Aktionen</span>,
                        render: (r: Record<string, unknown>) => (
                          <Button ariaLabel={`${r.name as string}: Preis ändern oder bearbeiten`} onClick={() => oeffnen(r.z as PreisZeile)}>
                            Bearbeiten
                          </Button>
                        ),
                      }]
                    : []),
                ]}
                rows={gezeigt.map((z) => ({
                  id: z.id,
                  z,
                  name: z.name,
                  nummer: z.artikelnummer ? `Art.-Nr. ${z.artikelnummer}` : undefined,
                  lieferant: z.lieferant ?? "[Lieferant]",
                  preis: preisText(z.preis_pro_einheit, z.einheit),
                  herkunft: herkunftText(z) || undefined,
                  aktiv: z.aktiv !== false,
                }))}
              />
              {treffer.length > MAX_ZEILEN ? (
                <p className="pl-small">Es werden die ersten {MAX_ZEILEN} von {formatZahl(treffer.length)} Artikeln gezeigt. Suche oder Lieferant grenzen ein.</p>
              ) : null}
            </>
          ) : (
            <EmptyState
              title="Kein Artikel gefunden"
              text="Andere Suche oder anderen Lieferanten wählen."
              {...(planen ? { actionLabel: "Neuen Artikel erfassen", icon: "plus" as const, onAction: () => oeffnen(null) } : {})}
            />
          )
        ) : fehler ? (
          <p className="pl-muted" role="status">Keine Daten.</p>
        ) : (
          <Skeleton variant="zeile" label="Preisliste wird geladen" />
        )}
      </Card>

      {offen ? (
        <ArtikelBearbeiten
          key={bearbeiten?.id ?? "neu"}
          zeile={bearbeiten}
          lieferanten={daten?.lieferanten ?? []}
          vorschlagLieferant={filter.lieferant && filter.lieferant !== OHNE ? filter.lieferant : undefined}
          onClose={() => setOffen(false)}
          onGespeichert={async (text) => {
            setOffen(false);
            await neuLaden();
            melden(text);
          }}
        />
      ) : null}
    </>
  );
}
