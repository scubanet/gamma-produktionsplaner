"use client";

import { PatisserieHinweis, usePatisserie } from "@/components/Patisserie";
import { ausgeblendet, ohnePatisserie } from "@/lib/patisserie";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Card, Checkbox, DataTable, Dialog, KpiTile, Notice, SegmentedControl, StatusPill, TextField, type DataTableColumn, Skeleton, EmptyState } from "@/lib/planer";
import { supabase } from "@/lib/supabase";
import { saisonAktuell } from "@/lib/saison";
import { alleSeiten } from "@/lib/seiten";
import { formatDatum, formatMenge, formatZahl } from "@/lib/format";
import { datumGueltig, hinweisPill, planNachWelle, vorschlagNachTag, type PlanWelle, type PlanZeile, type Uebersicht, type Vorschlag } from "@/lib/wellen";

import { aufgabenAus, fortschritt, personen as personenAus, schluessel, type Aufgabe, type ChecklisteZeile } from "@/lib/checkliste";
import { checklisteSpeichern } from "@/lib/checkliste-speichern";
import { ZustaendigDialog } from "@/components/produktion/ZustaendigDialog";
import { fehlerText } from "@/lib/fehler";
import { useStufe } from "@/components/Anmeldung";
import { darf } from "@/lib/stufe";
import { Seitenzweck } from "@/components/Seitenzweck";

type Daten = { uebersicht: Uebersicht; vorschlag: Vorschlag[]; plan: PlanZeile[]; checkliste: ChecklisteZeile[] };
/** Eine Komponente in einer Welle; nr ist die Welle der Komponente im Vorschlag (Schlüssel der Checkliste). */
type Ziel = { komponenteId: string; komponente: string; kategorie: string; nr: number };
type WelleForm = { welle: PlanWelle; datum: string; bemerkung: string; fehler: string | null };

const STATUS_PILL: Record<string, "ok" | "warn" | "info"> = { ok: "ok", offen: "warn", Zukauf: "info" };
const wert = (e: unknown) => (e as { target: HTMLInputElement }).target.value;

async function laden(): Promise<Daten | null> {
  // Aktuelle Saison nach der Regel der Datenbank (saison_aktuell): die des nächsten Anlasses.
  const id = await saisonAktuell();
  if (!id) return null;
  const u = await supabase.from("wellen_uebersicht").select("*").eq("saison_id", id).maybeSingle();
  if (u.error) throw u.error;
  if (!u.data?.saison_id) return null;
  const saison = u.data.saison_id;
  const [vorschlag, plan, checkliste] = await Promise.all([
    alleSeiten<Vorschlag>((von, bis) => supabase.from("wellen_vorschlag").select("*").eq("saison_id", saison).order("produktion_am").order("komponente_id").range(von, bis)),
    alleSeiten<PlanZeile>((von, bis) => supabase.from("wellenplan").select("*").eq("saison_id", saison).order("nummer").order("komponente_id").range(von, bis)),
    alleSeiten<ChecklisteZeile>((von, bis) => supabase.from("produktion_checkliste").select("*").eq("saison_id", saison).gt("welle_nr", 0).order("komponente_id").order("welle_nr").range(von, bis)),
  ]);
  return { uebersicht: u.data, vorschlag, plan, checkliste };
}

export default function Wellen() {
  const stufe = useStufe();
  const planen = darf(stufe, "planen");
  const [daten, setDaten] = useState<Daten | null | undefined>(undefined);
  const [hinweis, setHinweis] = useState<{ titel: string; text: string } | null>(null);
  const [meldung, setMeldung] = useState("");
  const [ansicht, setAnsicht] = useState<"" | "plan" | "vorschlag">("");
  const [uebernehmenOffen, setUebernehmenOffen] = useState(false);
  const [uebernimmt, setUebernimmt] = useState(false);
  const [form, setForm] = useState<WelleForm | null>(null);
  const [formOffen, setFormOffen] = useState(false);
  const [speichert, setSpeichert] = useState(false);
  const [aufgaben, setAufgaben] = useState<Map<string, Aufgabe>>(new Map());
  const [zustaendigZiel, setZustaendigZiel] = useState<Ziel | null>(null);
  const meldungRef = useRef<HTMLParagraphElement>(null);
  const anfrage = useRef(0);

  const neuLaden = useCallback(() => {
    const nr = ++anfrage.current;
    return laden().then(
      (d) => {
        if (nr === anfrage.current) {
          setDaten(d);
          setAufgaben(aufgabenAus(d?.checkliste ?? []));
        }
        return true;
      },
      (e: Error) => {
        if (nr === anfrage.current) setHinweis({ titel: "Wellen nicht geladen", text: fehlerText(e) });
        return false;
      },
    );
  }, []);

  useEffect(() => {
    neuLaden();
  }, [neuLaden]);

  const melden = (text: string) => {
    setHinweis(null);
    setMeldung(text);
    requestAnimationFrame(() => meldungRef.current?.focus());
  };

  const u = daten?.uebersicht ?? null;
  const hatPlan = (u?.plan_wellen ?? 0) > 0;
  const zeigt = ansicht || (hatPlan ? "plan" : "vorschlag");
  // Patisserie ausgeblendet (Knopf in der Kopfzeile): nur die Anzeige; Wellen und Mengen rechnet weiter die Datenbank.
  const pat = usePatisserie();
  const patIst = (z: { komponente_id: string | null }) => pat.komponente(z.komponente_id);
  const planWellen = planNachWelle(ohnePatisserie(daten?.plan ?? [], pat.zeigen, patIst));
  const vorschlagWellen = vorschlagNachTag(ohnePatisserie(daten?.vorschlag ?? [], pat.zeigen, patIst));
  const patWeg = ausgeblendet(zeigt === "plan" ? daten?.plan ?? [] : daten?.vorschlag ?? [], pat.zeigen, patIst);

  async function uebernehmen() {
    if (!u?.saison_id) return;
    setUebernimmt(true);
    const r = await supabase.rpc("wellenplan_uebernehmen", { p_saison: u.saison_id });
    setUebernimmt(false);
    setUebernehmenOffen(false);
    if (r.error) return setHinweis({ titel: "Vorschlag nicht übernommen", text: fehlerText(r.error) });
    setAnsicht("plan");
    if (await neuLaden()) melden(`Wellenplan mit ${r.data} Welle(n) angelegt.`);
  }

  async function welleSpeichern() {
    if (!form) return;
    if (!datumGueltig(form.datum)) return setForm({ ...form, fehler: "Datum im Kalender wählen." });
    setSpeichert(true);
    const r = await supabase.from("produktionswelle").update({ datum: form.datum, bemerkung: form.bemerkung.trim() || null }).eq("id", form.welle.welleId);
    setSpeichert(false);
    if (r.error) return setForm({ ...form, fehler: fehlerText(r.error) });
    setFormOffen(false);
    if (await neuLaden()) melden(`Welle ${form.welle.nummer} gespeichert: ${formatDatum(form.datum)}. Prüfhinweise neu gerechnet.`);
  }

  const stand = fortschritt(aufgaben.values());
  const personen = personenAus(aufgaben.values());

  /** Zuständig oder Erledigt für eine Komponente in den genannten Wellen speichern. */
  async function aufgabeSpeichern(komponenteId: string, wellen: number[], teil: { zustaendig: string | null } | { erledigt_am: string | null }): Promise<string | null> {
    if (!u?.saison_id) return "Keine Saison geladen.";
    const vorher = new Map(aufgaben);
    setAufgaben((m) => {
      const k = new Map(m);
      for (const nr of wellen) {
        const alt = k.get(schluessel(komponenteId, nr));
        k.set(schluessel(komponenteId, nr), { komponente_id: komponenteId, welle_nr: nr, zustaendig: alt?.zustaendig ?? null, erledigt_am: alt?.erledigt_am ?? null, ...teil });
      }
      return k;
    });
    const r = await checklisteSpeichern(u.saison_id, komponenteId, wellen, teil);
    if ("fehler" in r) {
      setAufgaben(vorher);
      return r.fehler;
    }
    setAufgaben((m) => {
      const k = new Map(m);
      for (const a of r.zeilen) k.set(schluessel(a.komponente_id, a.welle_nr), a);
      return k;
    });
    return null;
  }

  async function abhaken(z: Ziel, an: boolean) {
    setHinweis(null);
    const f = await aufgabeSpeichern(z.komponenteId, [z.nr], { erledigt_am: an ? new Date().toISOString() : null });
    if (f) setHinweis({ titel: "Nicht gespeichert", text: `${z.komponente}: ${f}` });
  }

  /** Felder der Checkliste für eine Tabellenzeile; ohne Schlüssel (sollte nicht vorkommen) bleibt die Zeile ohne Häkchen. */
  const checkFelder = (komponenteId: string | null, komponente: string | null, kategorie: string | null, nr: number | null) => {
    const ziel: Ziel | null = komponenteId && nr ? { komponenteId, komponente: komponente ?? "[Komponente]", kategorie: kategorie ?? "", nr } : null;
    const a = ziel ? aufgaben.get(schluessel(ziel.komponenteId, ziel.nr)) : undefined;
    return { ziel, erledigtAm: a?.erledigt_am ?? null, zustaendig: a?.zustaendig ?? null };
  };
  const erledigtIn = (zeilen: { komponente_id: string | null; nr: number | null }[]) =>
    zeilen.filter((z) => z.komponente_id && z.nr && aufgaben.get(schluessel(z.komponente_id, z.nr))?.erledigt_am).length;

  const erledigtSpalte: DataTableColumn = {
    key: "erledigt",
    label: "Erledigt",
    render: (r) =>
      r.ziel ? (
        <Checkbox
          label={<span className="pl-sr">{`${r.komponente as string} in dieser Welle erledigt`}</span>}
          checked={!!r.erledigtAm}
          onChange={(e) => abhaken(r.ziel as Ziel, (e as { target: HTMLInputElement }).target.checked)}
        />
      ) : null,
  };
  const zustaendigSpalte: DataTableColumn = {
    key: "zustaendig",
    label: "Zuständig",
    render: (r) =>
      r.ziel ? (
        planen ? (
          <span className="pl-print-hide">
            <Button variant={r.zustaendig ? "secondary" : "dashed"} onClick={() => setZustaendigZiel(r.ziel as Ziel)} ariaLabel={`Zuständig für ${r.komponente as string} in dieser Welle`}>
              {(r.zustaendig as string | null) ?? "+ Zuständig"}
            </Button>
          </span>
        ) : (
          ((r.zustaendig as string | null) ?? "–")
        )
      ) : null,
  };

  // Menge der Welle hängt an der Annahme, wie Services den Wellen zugeordnet werden (Text unter den Tabellen).
  const mengeSpalte: DataTableColumn = { key: "mengeText", label: <span className="pl-assumed">Menge</span>, numeric: true };
  const basisSpalten: DataTableColumn[] = [
    erledigtSpalte,
    { key: "komponente", label: "Komponente", subKey: "kategorie", render: (r) => (r.erledigtAm ? <s className="pl-muted">{r.komponente as string}</s> : (r.komponente as string)) },
    zustaendigSpalte,
    { key: "status", label: "Status", render: (r) => <StatusPill status={STATUS_PILL[r.status as string] ?? "neutral"}>{r.status as string}</StatusPill> },
    mengeSpalte,
    { key: "haltbarkeit", label: <span className="pl-assumed">Haltbarkeit</span>, numeric: true },
  ];

  return (
    <>
      <header className="pl-head">
        <div>
          <div className="pl-crumb">
            <a href="/produktion/">Produktion</a> · {u?.saison ?? <Skeleton variant="zahl" />}
          </div>
          <h1 className="pl-h1">Produktionswellen</h1>
          <Seitenzweck seite="/produktion/wellen/" />
        </div>
        <div className="pl-actions pl-print-hide">
          <Button icon="print" onClick={() => window.print()} disabled={!daten}>Drucken / PDF</Button>
          {planen ? (
            <Button variant="primary" onClick={() => setUebernehmenOffen(true)} disabled={!vorschlagWellen.length}>
              {hatPlan ? "Vorschlag neu übernehmen" : "Vorschlag übernehmen"}
            </Button>
          ) : null}
        </div>
      </header>

      {hinweis ? <Notice role="alert" title={hinweis.titel}>{hinweis.text}</Notice> : null}
      <p className="pl-small pl-print-hide" role="status" tabIndex={-1} ref={meldungRef}>{meldung}</p>

      {daten === null ? <Notice title="Keine Saison">Es gibt noch keine Saison mit Anlässen.</Notice> : null}

      {u ? (
        <>
          <div className="pl-grid-4">
            <KpiTile label={hatPlan ? "Wellen im Plan" : "Wellen im Vorschlag"} value={formatZahl((hatPlan ? u.plan_wellen : u.vorschlag_wellen) ?? 0)} detail={hatPlan ? `Vorschlag: ${u.vorschlag_wellen}` : "noch kein Plan gespeichert"} />
            <KpiTile label="Komponenten mit Welle" value={formatZahl(u.komponenten_mit_welle ?? 0)} detail="haben eine Haltbarkeit" />
            <KpiTile label="ohne Welle" value={formatZahl((u.komponenten_offen ?? 0) + (u.komponenten_zukauf ?? 0) + (u.komponenten_vor_ort ?? 0))} detail={`${u.komponenten_offen} offen · ${u.komponenten_zukauf} Zukauf · ${u.komponenten_vor_ort} nur vor Ort`} />
            <KpiTile label="Prüfhinweise rot / gelb" value={hatPlan ? `${u.hinweise_rot} / ${u.hinweise_gelb}` : "–"} detail="zeigen an, sperren nichts" />
          </div>

          {(u.services_ohne_datum ?? 0) > 0 ? (
            <Notice title={`${u.services_ohne_datum} von ${u.services} Services ohne Datum`}>
              Ohne Datum weiss die Datenbank nicht, aus welcher Welle ein Service bedient wird: Die Mengen stehen als [Menge].{planen ? " Bitte das Datum bei den Services im Anlass eintragen." : null}
            </Notice>
          ) : null}
          {(u.komponenten_offen ?? 0) > 0 ? (
            <Notice title={`${u.komponenten_offen} Komponenten noch offen`}>
              Ohne Produktionssystem gibt es keine Haltbarkeit und darum keine Welle.{planen ? " Zuteilen in der Systemzuteilung." : null}
            </Notice>
          ) : null}

          {hatPlan ? (
            <div className="pl-print-hide">
              <div className="pl-label">Ansicht</div>
              <SegmentedControl label="Ansicht" value={zeigt} onChange={(v) => setAnsicht(v as "plan" | "vorschlag")} options={[{ value: "plan", label: "Wellenplan" }, { value: "vorschlag", label: "Vorschlag der Datenbank" }]} />
            </div>
          ) : null}

          <PatisserieHinweis anzahl={patWeg} />
          {zeigt === "plan"
            ? planWellen.map((w) => (
                <Card
                  key={w.welleId}
                  title={`Welle ${w.nummer} · ${w.datum ? formatDatum(w.datum) : "[Datum]"}`}
                  meta={`spätestens ${w.spaetestens ? formatDatum(w.spaetestens) : "[Datum]"}${w.bemerkung ? ` · ${w.bemerkung}` : ""} · ${w.zeilen.length} Komponenten, ${erledigtIn(w.zeilen.map((z) => ({ komponente_id: z.komponente_id, nr: z.vorschlag_nr })))} erledigt${w.rot || w.gelb ? ` · ${w.rot} rot, ${w.gelb} gelb` : ""}`}
                  actions={planen ? (
                    <span className="pl-print-hide">
                      <Button
                        ariaLabel={`Datum der Welle ${w.nummer} ändern`}
                        onClick={() => {
                          setForm({ welle: w, datum: w.datum ?? "", bemerkung: w.bemerkung ?? "", fehler: null });
                          setFormOffen(true);
                        }}
                      >
                        Datum ändern
                      </Button>
                    </span>
                  ) : undefined}
                >
                  <DataTable
                    columns={[
                      ...basisSpalten,
                      { key: "haltbarBis", label: "haltbar bis", numeric: true },
                      {
                        key: "hinweis",
                        label: "Prüfhinweis",
                        render: (r) =>
                          r.farbe ? (
                            <span className="pl-sub">
                              <StatusPill status={hinweisPill(r.farbe as string) ?? "neutral"}>{r.farbe as string}</StatusPill> {r.hinweis as string}
                            </span>
                          ) : null,
                      },
                      { key: "herleitung", label: "Herleitung", detail: true, render: (r) => <span className="pl-small">{r.herleitung as string}</span> },
                    ]}
                    rows={w.zeilen.map((z) => ({
                      id: `${z.komponente_id}-${z.einheit}`,
                      ...checkFelder(z.komponente_id, z.komponente, z.kategorie, z.vorschlag_nr),
                      komponente: z.komponente,
                      kategorie: z.kategorie,
                      status: z.status ?? "",
                      mengeText: formatMenge(z.menge, z.einheit),
                      haltbarkeit: z.haltbarkeit_tage === null ? "[Haltbarkeit]" : `${z.haltbarkeit_tage} Tage`,
                      haltbarBis: z.haltbar_bis ? formatDatum(z.haltbar_bis) : "[Datum]",
                      farbe: z.hinweis_farbe,
                      hinweis: z.hinweis,
                      herleitung: z.herleitung ?? "[Herleitung fehlt]",
                    }))}
                  />
                </Card>
              ))
            : vorschlagWellen.map((w) => (
                <Card key={w.datum} title={`Welle ${w.nr} · ${formatDatum(w.datum)}`} meta={`spätester Produktionstag: Tag vor der Anlieferung, danach alle «Haltbarkeit» Tage · ${w.zeilen.length} Komponenten, ${erledigtIn(w.zeilen)} erledigt`}>
                  <DataTable
                    columns={[
                      ...basisSpalten,
                      { key: "haltbarBis", label: "haltbar bis", numeric: true },
                      {
                        key: "hinweis",
                        label: "Prüfhinweis",
                        render: (r) =>
                          r.hinweis ? (
                            <span className="pl-sub">
                              <StatusPill status="warn">gelb</StatusPill> {r.hinweis as string}
                            </span>
                          ) : null,
                      },
                      { key: "herleitung", label: "Herleitung", detail: true, render: (r) => <span className="pl-small">{r.herleitung as string}</span> },
                    ]}
                    rows={w.zeilen.map((z) => ({
                      id: `${z.komponente_id}-${z.einheit_total}`,
                      ...checkFelder(z.komponente_id, z.komponente, z.kategorie, z.nr),
                      komponente: z.komponente,
                      kategorie: z.kategorie,
                      status: z.status ?? "",
                      mengeText: formatMenge(z.menge, z.einheit_total),
                      haltbarkeit: `${z.haltbarkeit_tage} Tage`,
                      haltbarBis: z.haltbar_bis ? formatDatum(z.haltbar_bis) : "[Datum]",
                      hinweis:
                        [
                          (z.tage_ueber_haltbarkeit ?? 0) > 0 ? `letzter Service am ${formatDatum(z.letzter_service)}: ${z.tage_ueber_haltbarkeit} Tag(e) nach Ablauf der Haltbarkeit` : null,
                          z.anlieferung_knapp ? `Produktion am Tag der Anlieferung (${formatDatum(z.erste_anlieferung)}) oder später: Vorlauf prüfen` : null,
                        ]
                          .filter(Boolean)
                          .join("; ") || null,
                      herleitung: z.herleitung ?? "[Herleitung fehlt]",
                    }))}
                  />
                </Card>
              ))}

          {daten && !(zeigt === "plan" ? planWellen : vorschlagWellen).length ? <EmptyState title="Keine Wellen" text="Noch keine Komponente mit Haltbarkeit in einer Menülinie dieser Saison." actionLabel="Zur Systemzuteilung" href="/systemzuteilung/" /> : null}

          <p className="pl-small">
            <span className="pl-assumed">Haltbarkeit</span>: Annahme, noch mit Philipp und dem Küchenchef zu bestätigen. <span className="pl-assumed">Menge</span>: Annahme zur Zuordnung:
            Ein Service wird aus der spätesten Welle bedient, die vor seinem Datum produziert wird. Termine: erste Welle am Tag vor der Anlieferung, danach alle «Haltbarkeit» Tage.
            Erledigt und Zuständig gelten pro Komponente und Welle und bleiben erhalten, wenn der Vorschlag neu übernommen wird. <span className="pl-assumed">Annahme</span>: Ändern sich Anlassdaten oder
            Haltbarkeit, verschieben sich die Wellen; die Häkchen dann prüfen. Komponenten ohne Welle (Zukauf, offen, nur vor Ort) werden in der Produktionsliste abgehakt.
          </p>
        </>
      ) : daten === undefined ? (
        (hinweis ? <p className="pl-muted" role="status">Keine Daten.</p> : <Skeleton variant="zeile" label="Wellen werden geladen" />)
      ) : null}

      {zustaendigZiel ? (
        <ZustaendigDialog
          key={schluessel(zustaendigZiel.komponenteId, zustaendigZiel.nr)}
          komponente={zustaendigZiel.komponente}
          meta={zustaendigZiel.kategorie}
          wert={aufgaben.get(schluessel(zustaendigZiel.komponenteId, zustaendigZiel.nr))?.zustaendig ?? null}
          bekannte={personen}
          hinweis="Gilt für diese Komponente in dieser Welle."
          alleWellen={stand.get(zustaendigZiel.komponenteId)?.wellen.length}
          onClose={() => setZustaendigZiel(null)}
          onSpeichern={(n, fuerAlle) =>
            aufgabeSpeichern(zustaendigZiel.komponenteId, fuerAlle ? (stand.get(zustaendigZiel.komponenteId)?.wellen ?? [zustaendigZiel.nr]) : [zustaendigZiel.nr], { zustaendig: n })
          }
        />
      ) : null}

      <Dialog
        open={uebernehmenOffen}
        id="uebernehmen"
        title={hatPlan ? "Vorschlag neu übernehmen" : "Vorschlag übernehmen"}
        onClose={() => setUebernehmenOffen(false)}
        onCancel={(e) => uebernimmt && e.preventDefault()}
        actions={
          <>
            <Button onClick={() => setUebernehmenOffen(false)} disabled={uebernimmt}>Abbrechen</Button>
            <Button variant="primary" onClick={uebernehmen} disabled={uebernimmt}>{uebernimmt ? "Wird übernommen …" : "Als Wellenplan übernehmen"}</Button>
          </>
        }
      >
        <p>
          Aus dem Vorschlag entstehen {u?.vorschlag_wellen ?? 0} Wellen mit Datum und Komponenten. Das Datum jeder Welle lässt sich danach ändern.
        </p>
        {hatPlan ? <Notice title="Ersetzt den bestehenden Plan">Geänderte Daten und Bemerkungen der {u?.plan_wellen} bestehenden Wellen gehen verloren.</Notice> : null}
      </Dialog>

      <Dialog
        open={formOffen}
        id="welle"
        title={form ? `Welle ${form.welle.nummer}` : "Welle"}
        meta={form?.welle.spaetestens ? `spätestens ${formatDatum(form.welle.spaetestens)}` : undefined}
        onClose={() => setFormOffen(false)}
        onCancel={(e) => speichert && e.preventDefault()}
        actions={
          <>
            <Button onClick={() => setFormOffen(false)} disabled={speichert}>Abbrechen</Button>
            <Button variant="primary" onClick={welleSpeichern} disabled={speichert}>{speichert ? "Wird gespeichert …" : "Welle speichern"}</Button>
          </>
        }
      >
        {form ? (
          <>
            <div className="pl-grid-2">
              <TextField id="welle-datum" type="date" label="Produktionstag" value={form.datum} onChange={(e) => setForm({ ...form, datum: wert(e), fehler: null })} hint="Früher ist möglich, solange die Haltbarkeit bis zum letzten Service reicht; die Prüfhinweise zeigen es." />
              <TextField id="welle-bemerkung" label="Bemerkung" value={form.bemerkung} onChange={(e) => setForm({ ...form, bemerkung: wert(e), fehler: null })} />
            </div>
            {form.fehler ? <Notice role="alert" title="Nicht gespeichert">{form.fehler}</Notice> : null}
          </>
        ) : null}
      </Dialog>
    </>
  );
}
