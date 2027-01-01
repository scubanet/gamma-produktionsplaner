"use client";

import { useEffect, useState } from "react";
import { Button, Checkbox, DataTable, Dialog, EmptyState, Notice, Select, Skeleton, TextField } from "@/lib/planer";
import { supabase } from "@/lib/supabase";
import { fehlerText } from "@/lib/fehler";
import { formatMinuten } from "@/lib/format";
import { useStufe } from "@/components/Anmeldung";
import { darf } from "@/lib/stufe";
import { WOCHENTAGE, routineEingabe, routineFormular, routineStandard, tageText, tagUmschalten, type Routine, type RoutineFormular } from "@/lib/routine";

const wert = (e: unknown) => (e as { target: HTMLInputElement }).target.value;
const haken = (e: unknown) => (e as { target: HTMLInputElement }).target.checked;

/** Routinen pflegen: wiederkehrende Aufgaben, die an ihren Wochentagen in «Heute» erscheinen. */
export default function Routinen() {
  const planen = darf(useStufe(), "planen");
  const [liste, setListe] = useState<Routine[] | undefined>(undefined);
  const [fehler, setFehler] = useState<string | null>(null);
  const [meldung, setMeldung] = useState<string | null>(null);
  const [bearbeiten, setBearbeiten] = useState<{ r: Routine | null } | null>(null);
  const [stand, setStand] = useState(0);

  useEffect(() => {
    supabase
      .from("routine")
      .select("*")
      .order("reihenfolge")
      .order("name")
      .then((r) => {
        if (r.error) return setFehler(fehlerText(r.error));
        setFehler(null);
        setListe(r.data);
      });
  }, [stand]);

  return (
    <>
      <header className="pl-head">
        <div>
          <div className="pl-crumb"><a href="/heute/">Heute</a> · Routinen</div>
          <h1 className="pl-h1">Routinen</h1>
          <div className="pl-sub">Wiederkehrende Aufgaben wie Reinigung. Sie erscheinen an ihren Wochentagen in «Heute» und werden dort abgehakt.</div>
        </div>
        {planen ? (
          <div className="pl-actions pl-actions--unten">
            <Button variant="primary" icon="plus" onClick={() => setBearbeiten({ r: null })}>Routine erfassen</Button>
          </div>
        ) : null}
      </header>

      {fehler ? <Notice role="alert" title="Routinen nicht geladen">{fehler}</Notice> : null}
      {meldung ? <Notice role="status" tone="ok" title="Gespeichert">{meldung}</Notice> : null}
      {liste === undefined && !fehler ? <Skeleton variant="zeile" label="Routinen werden geladen" /> : null}
      {liste && !liste.length ? <EmptyState title="Noch keine Routinen" text="Erfasse z. B. die Küchenreinigung nach der Schicht." /> : null}
      {liste?.length ? (
        <DataTable
          columns={[
            { key: "name", label: "Routine", subKey: "unter" },
            { key: "tage", label: "Wochentage" },
            { key: "wer", label: "Verantwortlich" },
            { key: "dauer", label: "Dauer", numeric: true },
            { key: "status", label: "Status" },
            ...(planen
              ? [{ key: "aktion", label: "", render: (row: Record<string, unknown>) => (
                  <Button onClick={() => setBearbeiten({ r: liste.find((x) => x.id === row.id) ?? null })} ariaLabel={`${String(row.name)} bearbeiten`}>Bearbeiten</Button>
                ) }]
              : []),
          ]}
          rows={liste.map((r) => ({
            id: r.id,
            name: r.name,
            unter: [r.zeitpunkt, r.haccp ? "HACCP" : null, r.anlaesse_naechste_woche ? "mit Anlässen der nächsten Woche" : null, r.bemerkung].filter(Boolean).join(" · "),
            tage: tageText(r.wochentage),
            wer: r.zustaendig ?? (r.rolle ? `${r.rolle} (Rolle)` : "Alle"),
            dauer: r.dauer_min !== null ? formatMinuten(r.dauer_min) : "",
            status: r.aktiv ? "aktiv" : "pausiert",
          }))}
        />
      ) : null}
      <p className="pl-small">
        Die Temperaturkontrolle (HACCP) steht jeden Tag automatisch auf der Liste; die Kühlstellen pflegst du unter <a href="/temperatur/">Temperaturen</a>.
        Lagerentnahme und ablaufende Ware rechnet die Liste selbst aus dem Lager.
      </p>

      {bearbeiten ? (
        <RoutineDialog
          key={bearbeiten.r?.id ?? "neu"}
          routine={bearbeiten.r}
          onClose={() => setBearbeiten(null)}
          onGespeichert={(text) => {
            setMeldung(text);
            setStand((s) => s + 1);
          }}
        />
      ) : null}
    </>
  );
}

function RoutineDialog({ routine, onClose, onGespeichert }: { routine: Routine | null; onClose: () => void; onGespeichert: (text: string) => void }) {
  const [offen, setOffen] = useState(true);
  const [f, setF] = useState<RoutineFormular>(routine ? routineFormular(routine) : routineStandard());
  const [fehler, setFehler] = useState<string | null>(null);
  const [speichert, setSpeichert] = useState(false);
  const set = (teil: Partial<RoutineFormular>) => setF((alt) => ({ ...alt, ...teil }));
  // Verantwortliche Person aus den Zugängen wählen (Wunsch Dominik 06.12.2026); ein freier Name bleibt möglich.
  const [personen, setPersonen] = useState<string[]>([]);
  useEffect(() => {
    supabase.rpc("aufgabe_personen").then((r) => {
      if (!r.error) setPersonen([...new Set(r.data.map((p) => p.name))]);
    });
  }, []);
  const gewaehlt = f.zustaendig.trim();

  async function speichern() {
    const d = routineEingabe(f);
    if ("fehler" in d) return setFehler(d.fehler);
    setSpeichert(true);
    setFehler(null);
    const r = routine ? await supabase.from("routine").update(d).eq("id", routine.id).select("id") : await supabase.from("routine").insert(d).select("id");
    setSpeichert(false);
    if (r.error) return setFehler(r.error.code === "23505" ? "Diese Routine gibt es schon." : fehlerText(r.error));
    if (!r.data?.length) return setFehler("Nicht gespeichert: keine Berechtigung.");
    onGespeichert(routine ? `${d.name} gespeichert.` : `${d.name} erfasst.`);
    setOffen(false);
  }

  return (
    <Dialog
      open={offen}
      id="routine"
      title={routine ? `Routine ${routine.name}` : "Routine erfassen"}
      meta="Erscheint an den gewählten Wochentagen in «Heute»"
      onClose={onClose}
      onCancel={(e) => speichert && e.preventDefault()}
      actions={
        <>
          <Button onClick={() => setOffen(false)} disabled={speichert}>Abbrechen</Button>
          <Button variant="primary" onClick={speichern} disabled={speichert}>{speichert ? "Wird gespeichert …" : "Speichern"}</Button>
        </>
      }
    >
      {fehler ? <Notice role="alert" title="Nicht gespeichert">{fehler}</Notice> : null}
      <TextField id="rt-name" label="Name" required value={f.name} onChange={(e) => set({ name: wert(e) })} placeholder="z. B. Küchenreinigung" />
      <fieldset className="pl-fieldset">
        <legend className="pl-label">Wochentage</legend>
        <div className="pl-actions">
          {WOCHENTAGE.map((t) => (
            <Checkbox key={t.nr} label={t.kurz} checked={f.wochentage.includes(t.nr)} onChange={() => set({ wochentage: tagUmschalten(f.wochentage, t.nr) })} />
          ))}
        </div>
      </fieldset>
      <TextField id="rt-zeit" label="Zeitpunkt (freiwillig)" value={f.zeitpunkt} onChange={(e) => set({ zeitpunkt: wert(e) })} placeholder="z. B. nach der Schicht" />
      <div className="pl-grid-2">
        <Select
          id="rt-verantwortlich"
          label="Verantwortlich (freiwillig)"
          value={personen.includes(gewaehlt) ? gewaehlt : ""}
          onChange={(v) => set({ zustaendig: v })}
          options={[{ value: "", label: "– niemand bestimmt –" }, ...personen.map((p) => ({ value: p, label: p }))]}
          hint="Bleibt für alle auf «Heute» sichtbar, mit diesem Namen."
        />
        <TextField id="rt-person" label="Oder Name eintragen" value={f.zustaendig} onChange={(e) => set({ zustaendig: wert(e) })} hint="Leer: Rolle oder alle" />
      </div>
      <TextField id="rt-rolle" label="Rolle (freiwillig)" value={f.rolle} onChange={(e) => set({ rolle: wert(e) })} placeholder="z. B. Abwasch-Crew" />
      <div className="pl-grid-2">
        <TextField id="rt-dauer" label="Dauer in Minuten (freiwillig)" numeric value={f.dauer} onChange={(e) => set({ dauer: wert(e) })} />
        <TextField id="rt-reihe" label="Reihenfolge" numeric value={f.reihenfolge} onChange={(e) => set({ reihenfolge: wert(e) })} hint="Kleinere Zahl steht weiter vorne" />
      </div>
      <TextField id="rt-bemerkung" label="Bemerkung (freiwillig)" value={f.bemerkung} onChange={(e) => set({ bemerkung: wert(e) })} />
      <Checkbox label="HACCP-relevant" checked={f.haccp} onChange={(e) => set({ haccp: haken(e) })} />
      <Checkbox label="Anlässe der nächsten Woche anzeigen (z. B. Wagen bereitstellen)" checked={f.anlaesse} onChange={(e) => set({ anlaesse: haken(e) })} />
      {routine ? <Checkbox label="Aktiv (erscheint in «Heute»)" checked={f.aktiv} onChange={(e) => set({ aktiv: haken(e) })} /> : null}
    </Dialog>
  );
}
