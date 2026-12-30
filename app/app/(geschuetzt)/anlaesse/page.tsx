"use client";

import { useEffect, useMemo, useState } from "react";
import { Button, Card, DataTable, Notice, Select, StatusPill, Skeleton, EmptyState } from "@/lib/planer";
import { merken, useGemerkt } from "@/lib/zwischenspeicher";
import { supabase } from "@/lib/supabase";
import { formatDatum, formatZahl } from "@/lib/format";
import { FILTER, FILTER_OFFEN, imFilter, statusLabel, statusPill, zeitraum } from "@/lib/anlass";
import type { Database } from "@/lib/database.types";
import { fehlerText } from "@/lib/fehler";
import { useStufe } from "@/components/Anmeldung";
import { darf } from "@/lib/stufe";
import { AnlassErfassen } from "@/components/anlass/AnlassErfassen";
import { Seitenzweck } from "@/components/Seitenzweck";

type Zeile = Database["public"]["Views"]["anlass_uebersicht"]["Row"];

async function laden(): Promise<Zeile[]> {
  const r = await supabase.from("anlass_uebersicht").select("*").neq("status", "offerte").order("datum", { nullsFirst: false });
  if (r.error) throw r.error;
  return r.data ?? [];
}

export default function Anlaesse() {
  const planen = darf(useStufe(), "planen");
  const [zeilen, setZeilen] = useState<Zeile[] | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [status, setStatus] = useState(FILTER_OFFEN);
  const [erfassen, setErfassen] = useState(false);

  useGemerkt<Zeile[]>("anlaesse", (g) => setZeilen((alt) => alt ?? g));
  useEffect(() => {
    merken("anlaesse", laden()).then(setZeilen, (e: Error) => setFehler(`Anlässe nicht geladen: ${fehlerText(e)}`));
  }, []);

  const sichtbar = useMemo(() => (zeilen ?? []).filter((z) => imFilter(z.status ?? "", status)), [zeilen, status]);

  const neu = () => setErfassen(true);
  // Vorlagen zum Kopieren: neueste zuerst, damit der letzte gleiche Anlass oben steht.
  const vorlagen = useMemo(
    () => [...(zeilen ?? [])].filter((z) => z.id && z.name).sort((a, b) => (b.datum ?? "").localeCompare(a.datum ?? "")).map((z) => ({ id: z.id as string, name: z.name as string })),
    [zeilen],
  );

  return (
    <>
      <header className="pl-head">
        <div>
          <div className="pl-crumb">Anlässe und Services</div>
          <h1 className="pl-h1">Anlässe</h1>
          <Seitenzweck seite="/anlaesse/" />
        </div>
        {planen ? (
          <div className="pl-actions">
            <Button variant="primary" icon="plus" onClick={neu}>Anlass erfassen</Button>
          </div>
        ) : null}
      </header>

      {fehler ? <Notice role="alert" title="Fehler">{fehler}</Notice> : null}

      <div className="pl-grid-3">
        <Select
          id="status"
          label="Anzeigen"
          value={status}
          onChange={setStatus}
          options={FILTER.map((f) => ({ value: f.value, label: f.label }))}
          hint="Am Morgen nach dem letzten Service geht ein Anlass von selbst auf «Durchgeführt» und steht dann im Archiv."
        />
      </div>

      <Card title="Anlässe" meta={zeilen ? `${sichtbar.length} von ${zeilen.length}` : undefined}>
        {zeilen ? (
          sichtbar.length ? (
            <DataTable
              rowHref={(r) => `/anlaesse/bearbeiten/?id=${r.id as string}`}
              columns={[
                {
                  key: "name",
                  label: "Anlass",
                  render: (r) => (
                    <a className="pl-link" href={`/anlaesse/bearbeiten/?id=${r.id as string}`}>
                      {r.name as string}
                    </a>
                  ),
                },
                { key: "nummerText", label: "Nummer" },
                { key: "datumText", label: "Datum", numeric: true },
                { key: "ortText", label: "Ort" },
                { key: "status", label: "Status", render: (r) => <StatusPill status={statusPill(r.status as string)}>{statusLabel(r.status as string)}</StatusPill> },
                { key: "saisonText", label: "Saison" },
                { key: "servicesText", label: "Services / Gäste", numeric: true },
                { key: "linien", label: "Menülinien", numeric: true },
              ]}
              rows={sichtbar.map((z) => ({
                id: z.id,
                name: z.name,
                status: z.status ?? "",
                nummerText: z.nummer ?? "[Nummer]",
                datumText: zeitraum(z.datum ?? null, z.datum_bis ?? null, formatDatum),
                ortText: z.ort ?? "[Ort]",
                saisonText: z.saison ?? "[Saison]",
                servicesText: z.services ? `${z.services} / ${formatZahl(z.gaeste_services ?? 0)}` : "[Services]",
                linien: z.menuelinien ?? 0,
              }))}
            />
          ) : (
            zeilen.length ? (
              <EmptyState title="Keine Anlässe in dieser Ansicht" actionLabel="Alle anzeigen" onAction={() => setStatus("alle")} />
            ) : planen ? (
              <EmptyState title="Noch keine Anlässe" actionLabel="Ersten Anlass erfassen" icon="plus" onAction={neu} />
            ) : (
              <EmptyState title="Noch keine Anlässe" />
            )
          )
        ) : (
          (fehler ? <p className="pl-muted" role="status">Keine Daten.</p> : <Skeleton variant="zeile" label="Anlässe werden geladen" />)
        )}
      </Card>
      {planen && erfassen ? <AnlassErfassen onClose={() => setErfassen(false)} vorlagen={vorlagen} /> : null}
    </>
  );
}
