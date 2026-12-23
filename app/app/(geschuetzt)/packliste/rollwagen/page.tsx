"use client";

// Rollwagen der Woche (Wunsch Dominik 05.12.2026): Im Kühlraum steht alles auf Rollwagen. Pro Service bestätigter
// Anlässe ein Wagen mit Etikett; die Datenbank legt sie am Freitag um 14:00 für die nächste Woche an (pg_cron) und
// legt die Etiketten in die Liste «Zu drucken» auf «Heute» (23.12.2026). Hier: Stand der Etiketten, drucken, fehlende anlegen.
import { useCallback, useEffect, useState } from "react";
import { Button, DataTable, EmptyState, Notice, Skeleton, StatusPill, TextField } from "@/lib/planer";
import { supabase } from "@/lib/supabase";
import { fehlerText } from "@/lib/fehler";
import { formatDatum, formatZahl } from "@/lib/format";
import { etikettStand, kisteTitel, naechsterMontag, plusTage } from "@/lib/packliste";
import { DruckZustand } from "@/components/DruckZustand";
import type { Database } from "@/lib/database.types";

type Zeile = Database["public"]["Views"]["rollwagen_liste"]["Row"];
const wert = (e: unknown) => (e as { target: HTMLInputElement }).target.value;

export default function Rollwagen() {
  const [von, setVon] = useState(() => naechsterMontag(new Date()));
  const [zeilen, setZeilen] = useState<Zeile[] | null>(null);
  const [gebinde, setGebinde] = useState<string | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [meldung, setMeldung] = useState("");
  const [laeuft, setLaeuft] = useState(false);
  const bis = von ? plusTage(von, 6) : "";

  const laden = useCallback(() => {
    if (!von) return;
    void supabase.from("rollwagen_liste").select("*").gte("datum", von).lte("datum", bis).order("datum").order("reihenfolge").order("laufnummer").then(
      ({ data, error }) => (error ? setFehler(fehlerText(error)) : (setZeilen(data ?? []), setFehler(null))),
      (e: Error) => setFehler(fehlerText(e)),
    );
  }, [von, bis]);

  useEffect(() => {
    laden();
    void supabase.from("gebinde").select("id").eq("art", "rollwagen").eq("aktiv", true).order("name").limit(1).maybeSingle().then(({ data }) => setGebinde(data?.id ?? null), () => {});
  }, [laden]);

  async function ausfuehren(f: () => PromiseLike<{ error: { message: string } | null; data?: unknown }>, ok: (data: unknown) => string) {
    setLaeuft(true);
    const r = await f();
    setLaeuft(false);
    if (r.error) return setMeldung(fehlerText(r.error));
    setMeldung(ok(r.data));
    laden();
  }

  const ohne = (zeilen ?? []).filter((z) => !z.code).length;
  const gedruckt = (zeilen ?? []).filter((z) => z.druck_status === "gedruckt").length;
  const mitWagen = (zeilen ?? []).filter((z) => z.code).length;

  return (
    <>
      <header className="pl-head">
        <div>
          <div className="pl-crumb"><a href="/packliste/">Packliste</a></div>
          <h1 className="pl-h1">Rollwagen</h1>
          <div className="pl-sub">Pro Service ein Rollwagen mit Etikett. Am Freitag um 14:00 legt die Datenbank die Wagen für die nächste Woche an; die Etiketten stehen dann auf <a href="/heute/">Heute</a> unter «Zu drucken».</div>
        </div>
        <div className="pl-actions pl-print-hide">
          <Button icon="print" onClick={() => window.print()}>Drucken</Button>
        </div>
      </header>
      <DruckZustand />
      {fehler ? <Notice role="alert" title="Rollwagen nicht geladen">{fehler}</Notice> : null}
      <p className="pl-small" role="status">{meldung}</p>

      <div className="pl-grid-3 pl-print-hide">
        <TextField id="rollwagen-von" type="date" label="Woche ab" value={von} onChange={(e) => setVon(wert(e))} hint={bis ? `bis ${formatDatum(bis)}` : undefined} />
      </div>

      {zeilen === null ? (
        fehler ? null : <Skeleton variant="karte" label="Rollwagen werden geladen" />
      ) : !zeilen.length ? (
        <EmptyState title="Keine Services" text="In dieser Woche hat kein bestätigter Anlass einen Service." />
      ) : (
        <>
          <div className="pl-list-row">
            <span className="pl-lead pl-mono">{`${formatZahl(gedruckt)} von ${formatZahl(mitWagen)} Etiketten gedruckt${ohne ? ` · ${formatZahl(ohne)} ${ohne === 1 ? "Service" : "Services"} ohne Rollwagen` : ""}`}</span>
            {ohne ? (
              <span className="pl-actions pl-print-hide">
                <Button variant="primary" disabled={laeuft} onClick={() => void ausfuehren(() => supabase.rpc("rollwagen_jetzt"), (d) => (d as { meldung?: string })?.meldung ?? "Rollwagen angelegt.")}>
                  Fehlende Rollwagen jetzt anlegen
                </Button>
              </span>
            ) : null}
          </div>
          <p className="pl-small">«Jetzt anlegen» nimmt alle bestätigten Services bis Ende nächster Woche, wie der Lauf am Freitag.</p>
          <DataTable
            columns={[
              { key: "datum", label: "Datum", render: (r) => formatDatum(r.datum as string) },
              { key: "service", label: "Anlass und Service", render: (r) => `${r.anlass} · ${r.service}`, subKey: "ort" },
              { key: "code", label: "Rollwagen", render: (r) => (r.code ? <><span>{kisteTitel({ laufnummer: r.laufnummer as number, gebinde_art: "rollwagen" })}</span> <span className="pl-mono">{r.code as string}</span></> : "–") },
              { key: "kisten_auf", label: "Darauf", render: (r) => (r.code ? `${formatZahl((r.kisten_auf as number) ?? 0)} Kisten · ${formatZahl((r.beutel as number) ?? 0)} Beutel` : "") },
              { key: "druck_status", label: "Etikett", render: (r) => { const s = etikettStand(r as Zeile); return <StatusPill status={s.pill}>{s.text}</StatusPill>; } },
              {
                key: "aktion", label: <span className="pl-sr">Aktionen</span>, render: (r) => (
                  <span className="pl-actions pl-print-hide">
                    {r.druckauftrag_id ? (
                      <Button disabled={laeuft} ariaLabel={`Etikett ${r.code} ${r.druck_status === "zu_drucken" ? "" : "nochmals "}drucken`} onClick={() => void ausfuehren(() => supabase.rpc("druckauftrag_nochmals", { p_auftrag: r.druckauftrag_id as string }), () => `Etikett ${r.code} geht ${r.druck_status === "zu_drucken" ? "" : "nochmals "}an den Drucker.`)}>
                        {r.druck_status === "zu_drucken" ? "Drucken" : "Nochmals drucken"}
                      </Button>
                    ) : null}
                    {gebinde ? (
                      <Button disabled={laeuft} ariaLabel={`Weiteren Rollwagen für ${r.service} anlegen`} onClick={() => void ausfuehren(() => supabase.rpc("kiste_erstellen", { p_service: r.service_id as string, p_gebinde: gebinde }), (d) => `Rollwagen ${(d as { laufnummer?: number })?.laufnummer ?? ""} für ${r.service} angelegt, Etikett auf «Heute» unter «Zu drucken».`)}>
                        {r.code ? "Weiterer Wagen" : "Wagen anlegen"}
                      </Button>
                    ) : null}
                    {r.service_id ? <Button href={`/packliste/ladeliste/?service=${r.service_id}`}>Ladeliste</Button> : null}
                  </span>
                ),
              },
            ]}
            rows={zeilen.map((z) => ({ ...z, id: `${z.service_id}-${z.code ?? "ohne"}` }))}
          />
        </>
      )}
    </>
  );
}
