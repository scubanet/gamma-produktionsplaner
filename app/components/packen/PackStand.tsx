"use client";

// Soll und Ist beim Scannen (Wunsch Dominik 05.12.2026): was gepackt ist, nach Rollwagen und Paletten gruppiert, und
// was laut Packliste gepackt sein sollte. Alle Zahlen kommen aus den Views ladeliste, packliste_position und
// packliste_fortschritt; hier wird nur angezeigt.
import { Card, DataTable, EmptyState, StatusPill } from "@/lib/planer";
import { formatDatum, formatZahl } from "@/lib/format";
import {
  abteilungen, fortschrittBreite, fortschrittText, gewichtTraeger, kisteTitel, kistenZustand, ladeGruppen, ladeInhalt, positionText,
  type Fortschritt, type Lade, type Position,
} from "@/lib/packliste";

type Props = {
  lade: Lade[];
  positionen: Position[];
  fortschritt: Fortschritt | null;
  /** Kontrolle (Sicherheitskontrolle): Spalte «kontrolliert» zeigen. */
  kontrolle?: boolean;
  /** Code des gewählten Rollwagens oder der gewählten Palette: wird zuerst gezeigt. */
  aktiv?: string;
  /** Nur die Karte «Gepackt» (in der Packliste steht das Soll schon darüber). */
  nurGepackt?: boolean;
};

export default function PackStand({ lade, positionen, fortschritt, kontrolle, aktiv, nurGepackt }: Props) {
  const gruppen = ladeGruppen(lade);
  if (aktiv) gruppen.sort((a, b) => Number(b.traeger?.code === aktiv) - Number(a.traeger?.code === aktiv));
  const soll = abteilungen(positionen);
  const spalten = [
    { key: "titel", label: "Kiste", subKey: "code", render: (r: Record<string, unknown>) => `${r.beipack_zu_titel ? "↳ " : ""}${kisteTitel(r as Lade)}${r.beipack_zu_titel ? ` (Beipack zu ${r.beipack_zu_titel})` : ""}` },
    { key: "inhalt", label: "Inhalt", render: (r: Record<string, unknown>) => ladeInhalt(r as Lade) },
    { key: "standort", label: "Standort", render: (r: Record<string, unknown>) => (r.standort as string | null) ?? "–" },
    { key: "gewicht", label: "Gewicht", numeric: true, render: (r: Record<string, unknown>) => (r.brutto_kg === null ? "[Gewicht]" : `${formatZahl(r.brutto_kg as number, 2)} kg`) },
    kontrolle
      ? { key: "kontrolliert_am", label: "Kontrolle", render: (r: Record<string, unknown>) => (r.kontrolliert_am ? <StatusPill status="ok">kontrolliert</StatusPill> : <StatusPill status="info">fehlt noch</StatusPill>) }
      : { key: "zustand", label: "Zustand", render: (r: Record<string, unknown>) => <StatusPill status={kistenZustand(r.zustand as string).pill}>{kistenZustand(r.zustand as string).text}</StatusPill> },
  ];

  return (
    <>
      <Card title="Gepackt" meta={lade.length ? `${formatZahl(lade.filter((l) => !l.traeger).length)} Kisten, ${formatZahl(lade.filter((l) => l.traeger).length)} Rollwagen und Paletten` : undefined}>
        {gruppen.length ? (
          gruppen.map((g) => (
            <section key={g.traeger?.code ?? "lose"}>
              <h3 className="pl-section-title" title={g.traeger?.herleitung ?? undefined}>
                {g.traeger
                  ? `${kisteTitel(g.traeger)} · ${ladeInhalt(g.traeger)} · ${gewichtTraeger(g.traeger)}${g.traeger.eingerollt_am ? ` · eingerollt ${formatDatum(g.traeger.eingerollt_am)}` : ""}${g.traeger.service_id && g.kisten.some((k) => k.service_id !== g.traeger?.service_id) ? " · mehrere Services" : ""}`
                  : "Ohne Rollwagen oder Palette"}
              </h3>
              {g.traeger?.herleitung ? <p className="pl-small">{g.traeger.herleitung}</p> : null}
              {g.kisten.length ? (
                <DataTable columns={spalten} rows={g.kisten.map((k) => ({ ...k, id: k.code ?? "" }))} />
              ) : (
                <p className="pl-muted">Noch keine Kiste darauf.</p>
              )}
            </section>
          ))
        ) : (
          <EmptyState title="Noch nichts gepackt" text="Kisten erscheinen hier, sobald sie angelegt sind." />
        )}
      </Card>
      {nurGepackt ? null : <Card title="Soll laut Packliste" meta={fortschritt?.herleitung ?? undefined}>
        <div className="pl-list-row">
          <span className="pl-lead pl-mono">{fortschrittText(fortschritt)}</span>
          <span className="pl-progress" role="progressbar" aria-label="Packliste erledigt" aria-valuemin={0} aria-valuemax={fortschritt?.positionen ?? 0} aria-valuenow={fortschritt?.erledigt ?? 0}>
            <span className="pl-progress__bar" style={{ width: `${fortschrittBreite(fortschritt)}%` }} />
          </span>
        </div>
        {soll.length ? (
          soll.map((a) => (
            <section key={a.titel}>
              <h3 className="pl-section-title">{a.titel} · {a.total - a.offen} von {a.total}</h3>
              <DataTable
                columns={[
                  { key: "name", label: "Position" },
                  { key: "stand", label: "Soll und Ist", render: (r) => positionText(r as Position) },
                  { key: "erledigt", label: "Stand", render: (r) => (r.erledigt ? <StatusPill status="ok">gepackt</StatusPill> : <StatusPill status="info">fehlt noch</StatusPill>) },
                ]}
                rows={a.positionen.map((p) => ({ ...p, id: p.position ?? "" }))}
              />
            </section>
          ))
        ) : (
          <p className="pl-muted">Für diesen Service steht nichts im Bedarf.</p>
        )}
      </Card>}
    </>
  );
}
