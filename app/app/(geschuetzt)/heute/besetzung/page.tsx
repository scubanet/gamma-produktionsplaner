"use client";

import { useCallback, useEffect, useState } from "react";
import { Button, Checkbox, DataTable, Dialog, EmptyState, Notice, Select, Skeleton, TextField } from "@/lib/planer";
import { supabase } from "@/lib/supabase";
import { fehlerText } from "@/lib/fehler";
import { formatDatum } from "@/lib/format";
import { heuteZuerich, plusTage } from "@/lib/kleinanlass";
import { tagKurz, tagLesen } from "@/lib/tagesliste";
import { useStufe } from "@/components/Anmeldung";
import { darf } from "@/lib/stufe";
import { besetzungNeu, montagVon, POSTEN, stammFolge, stunden, wochenTage, zeitEingabe, zeitKurz, type BesetzungSumme, type BesetzungTag, type Mitarbeiter } from "@/lib/tagesplan";

const wert = (e: unknown) => (e as { target: HTMLInputElement }).target.value;
const haken = (e: unknown) => (e as { target: HTMLInputElement }).target.checked;

/**
 * Besetzung der Produktion: wer an welchem Tag da ist (Wochenraster) und die Stammliste.
 * Daraus rechnet «Heute» die Stunden pro Person gegen die zugeteilten Aufgaben.
 */
export default function Besetzung() {
  const planen = darf(useStufe(), "planen");
  const heute = heuteZuerich();
  const [montag, setMontag] = useState(() => montagVon(typeof window === "undefined" ? heute : tagLesen(new URLSearchParams(window.location.search).get("tag"), heute)));
  const [mitWochenende, setMitWochenende] = useState(false);
  const [leute, setLeute] = useState<Mitarbeiter[] | undefined>(undefined);
  const [eintraege, setEintraege] = useState<BesetzungTag[]>([]);
  const [summen, setSummen] = useState<BesetzungSumme[]>([]);
  const [fehler, setFehler] = useState<string | null>(null);
  const [meldung, setMeldung] = useState<string | null>(null);
  const [person, setPerson] = useState<{ m: Mitarbeiter | null } | null>(null);
  const [zeit, setZeit] = useState<BesetzungTag | null>(null);
  const [laeuft, setLaeuft] = useState(false);
  const tage = wochenTage(montag, mitWochenende);

  const laden = useCallback(() => {
    const bis = plusTage(montag, 6);
    return Promise.all([
      supabase.from("mitarbeiter").select("*").order("reihenfolge").order("name"),
      supabase.from("besetzung_tag").select("*").gte("tag", montag).lte("tag", bis),
      supabase.from("besetzung_tag_summe").select("*").gte("tag", montag).lte("tag", bis),
    ]).then(([m, b, s]) => {
      const f = m.error ?? b.error ?? s.error;
      if (f) return setFehler(fehlerText(f));
      setFehler(null);
      setLeute([...(m.data ?? [])].sort(stammFolge));
      setEintraege(b.data ?? []);
      setSummen(s.data ?? []);
    });
  }, [montag]);

  useEffect(() => {
    void laden();
  }, [laden]);

  function woche(n: number) {
    const neu = plusTage(montag, 7 * n);
    setMontag(neu);
    window.history.replaceState(null, "", `/heute/besetzung/?tag=${neu}`);
  }

  async function umschalten(m: Mitarbeiter, tag: string, da: boolean) {
    setLaeuft(true);
    setMeldung(null);
    const r = da
      ? await supabase.from("besetzung").insert(besetzungNeu(m, tag)).select("tag")
      : await supabase.from("besetzung").delete().eq("tag", tag).eq("mitarbeiter_id", m.id).select("tag");
    setLaeuft(false);
    if (r.error) return setFehler(fehlerText(r.error));
    if (!r.data?.length) return setFehler("Nicht gespeichert: Einteilen dürfen nur Planer.");
    void laden();
  }

  async function wieLetzteWoche() {
    setLaeuft(true);
    const r = await supabase.rpc("besetzung_kopieren", { p_von: plusTage(montag, -7), p_nach: montag });
    setLaeuft(false);
    if (r.error) return setFehler(fehlerText(r.error));
    setMeldung(r.data ? `${r.data} ${r.data === 1 ? "Eintrag" : "Einträge"} von der Vorwoche übernommen; bestehende blieben unverändert.` : "Nichts übernommen: die Vorwoche ist leer oder schon alles eingetragen.");
    void laden();
  }

  const eintrag = (mId: string, tag: string) => eintraege.find((e) => e.mitarbeiter_id === mId && e.tag === tag);
  const aktive = (leute ?? []).filter((m) => m.aktiv || eintraege.some((e) => e.mitarbeiter_id === m.id));

  return (
    <>
      <header className="pl-head">
        <div>
          <div className="pl-crumb"><a href="/heute/">Heute</a> · Besetzung</div>
          <h1 className="pl-h1">Besetzung Woche {formatDatum(montag)} bis {formatDatum(tage[tage.length - 1])}</h1>
          <div className="pl-sub">Wer an welchem Tag in der Produktion arbeitet. Auf «Heute» stehen daraus die Stunden pro Person gegen die zugeteilten Aufgaben.</div>
        </div>
        <div className="pl-actions pl-actions--unten">
          <Button onClick={() => woche(-1)} ariaLabel="Vorherige Woche">Vorwoche</Button>
          <Button onClick={() => woche(1)} ariaLabel="Nächste Woche">Nächste Woche</Button>
          {planen ? <Button onClick={wieLetzteWoche} disabled={laeuft}>Wie letzte Woche</Button> : null}
          {planen ? <Button variant="primary" icon="plus" onClick={() => setPerson({ m: null })}>Person erfassen</Button> : null}
        </div>
      </header>

      <Checkbox label="Samstag und Sonntag zeigen (Wochenendeinsatz)" checked={mitWochenende} onChange={(e) => setMitWochenende(haken(e))} />
      {fehler ? <Notice role="alert" title="Nicht gespeichert oder nicht geladen">{fehler}</Notice> : null}
      {meldung ? <Notice role="status" tone="ok" title="Übernommen">{meldung}</Notice> : null}
      {leute === undefined && !fehler ? <Skeleton variant="zeile" label="Besetzung wird geladen" /> : null}
      {leute && !leute.length ? <EmptyState title="Noch niemand erfasst" text="Erfasse die Leute der Produktion mit ihren üblichen Zeiten." /> : null}

      {aktive.length ? (
        <DataTable
          columns={[
            { key: "name", label: "Person", subKey: "unter" },
            ...tage.map((t) => ({
              key: t,
              label: tagKurz(t),
              render: (row: Record<string, unknown>) => {
                const m = aktive.find((x) => x.id === row.id)!;
                const e = eintrag(m.id, t);
                const text = e ? `${zeitKurz(e.beginn)}–${zeitKurz(e.ende)}` : "";
                if (!planen) return <span title={e?.herleitung ?? undefined}>{text || "–"}</span>;
                return (
                  <div className="pl-list-row">
                    <Checkbox label={e ? "da" : "–"} checked={!!e} onChange={(ev) => !laeuft && umschalten(m, t, haken(ev))} />
                    {e ? (
                      <button type="button" className="pl-pass__rezept" onClick={() => setZeit(e)} aria-label={`${m.name} ${tagKurz(t)}: Zeiten ändern`} title={e.herleitung ?? undefined}>
                        {text}
                      </button>
                    ) : null}
                  </div>
                );
              },
            })),
            ...(planen
              ? [{ key: "aktion", label: "", render: (row: Record<string, unknown>) => (
                  <Button onClick={() => setPerson({ m: aktive.find((x) => x.id === row.id) ?? null })} ariaLabel={`${String(row.name)} bearbeiten`}>Bearbeiten</Button>
                ) }]
              : []),
          ]}
          rows={aktive.map((m) => ({
            id: m.id,
            name: m.name,
            unter: [m.posten, m.art === "freelancer" ? "Freelancer" : null, `${zeitKurz(m.beginn)}–${zeitKurz(m.ende)}`, m.aktiv ? null : "nicht mehr aktiv", m.bemerkung].filter(Boolean).join(" · "),
          }))}
        />
      ) : null}

      {aktive.length ? (
        <section>
          <h2 className="pl-section-title">Arbeitszeit pro Tag</h2>
          <DataTable
            columns={[{ key: "posten", label: "Posten" }, ...tage.map((t) => ({ key: t, label: tagKurz(t), numeric: true, render: (row: Record<string, unknown>) => {
              const s = summen.find((x) => x.tag === t && x.posten === row.posten);
              return s ? <span title={s.herleitung ?? undefined}>{`${s.personen} P. · ${stunden(s.arbeit_min)}`}</span> : "–";
            } }))]}
            rows={POSTEN.map((p) => ({ id: p, posten: p }))}
          />
          <p className="pl-small">Arbeitszeit = von–bis minus Pausen. Reinigung und Packen sind nicht abgezogen: sie stehen als Routinen mit ihrer Dauer auf «Heute» und lassen sich zuteilen.</p>
        </section>
      ) : null}

      {person ? (
        <PersonDialog
          key={person.m?.id ?? "neu"}
          m={person.m}
          onClose={() => setPerson(null)}
          onGespeichert={(text) => {
            setMeldung(text);
            void laden();
          }}
        />
      ) : null}
      {zeit ? <ZeitDialog key={`${zeit.mitarbeiter_id}|${zeit.tag}`} e={zeit} onClose={() => setZeit(null)} onGespeichert={() => void laden()} /> : null}
    </>
  );
}

/** Person der Stammliste erfassen oder ändern; übliche Zeiten sind die Vorgabe beim Einteilen. */
function PersonDialog({ m, onClose, onGespeichert }: { m: Mitarbeiter | null; onClose: () => void; onGespeichert: (text: string) => void }) {
  const [offen, setOffen] = useState(true);
  const [name, setName] = useState(m?.name ?? "");
  const [posten, setPosten] = useState(m?.posten ?? "Küche");
  const [art, setArt] = useState(m?.art ?? "fest");
  const [beginn, setBeginn] = useState(zeitKurz(m?.beginn) || "08:00");
  const [ende, setEnde] = useState(zeitKurz(m?.ende) || "18:00");
  const [pause, setPause] = useState(String(m?.pause_min ?? 60));
  const [reihe, setReihe] = useState(String(m?.reihenfolge ?? 0));
  const [bemerkung, setBemerkung] = useState(m?.bemerkung ?? "");
  const [zaehlt, setZaehlt] = useState(String(Math.round((m?.zaehlt ?? 1) * 100)));
  const [aktiv, setAktiv] = useState(m?.aktiv ?? true);
  const [fehler, setFehler] = useState<string | null>(null);
  const [speichert, setSpeichert] = useState(false);

  async function speichern() {
    const z = zeitEingabe({ beginn, ende, pause });
    if ("fehler" in z) return setFehler(z.fehler);
    if (!name.trim()) return setFehler("Name fehlt.");
    const prozent = Number(zaehlt.replace("%", "").trim() || NaN);
    if (!(prozent >= 0 && prozent <= 100)) return setFehler("Zählt zu: bitte eine Zahl von 0 bis 100.");
    const d = { name: name.trim(), posten, art, beginn: z.beginn, ende: z.ende, pause_min: z.pause_min, reihenfolge: Number.parseInt(reihe, 10) || 0, bemerkung: bemerkung.trim() || null, aktiv, zaehlt: prozent / 100 };
    setSpeichert(true);
    setFehler(null);
    const r = m ? await supabase.from("mitarbeiter").update(d).eq("id", m.id).select("id") : await supabase.from("mitarbeiter").insert(d).select("id");
    setSpeichert(false);
    if (r.error) return setFehler(r.error.code === "23505" ? "Diesen Namen gibt es schon." : fehlerText(r.error));
    if (!r.data?.length) return setFehler("Nicht gespeichert: keine Berechtigung.");
    onGespeichert(m ? `${d.name} gespeichert.` : `${d.name} erfasst.`);
    setOffen(false);
  }

  return (
    <Dialog
      open={offen}
      id="person"
      title={m ? m.name : "Person erfassen"}
      meta="Auch ohne Zugang zum Planer, z. B. Freelancer"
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
      <TextField id="ps-name" label="Name" required value={name} onChange={(e) => setName(wert(e))} placeholder="z. B. David" />
      <div className="pl-grid-2">
        <Select id="ps-posten" label="Posten" value={posten} onChange={setPosten} options={POSTEN.map((p) => ({ value: p, label: p }))} />
        <Select id="ps-art" label="Art" value={art} onChange={setArt} options={[{ value: "fest", label: "Fest angestellt" }, { value: "freelancer", label: "Freelancer" }]} />
      </div>
      <div className="pl-grid-2">
        <TextField id="ps-beginn" label="Übliche Zeit von" value={beginn} onChange={(e) => setBeginn(wert(e))} placeholder="08:00" />
        <TextField id="ps-ende" label="bis" value={ende} onChange={(e) => setEnde(wert(e))} placeholder="18:00" />
      </div>
      <div className="pl-grid-2">
        <TextField id="ps-pause" label="Pausen total (Minuten)" numeric value={pause} onChange={(e) => setPause(wert(e))} hint="Üblich: 15 + 30 + 15 = 60" />
        <TextField id="ps-reihe" label="Reihenfolge" numeric value={reihe} onChange={(e) => setReihe(wert(e))} hint="Kleinere Zahl steht weiter oben" />
      </div>
      <TextField id="ps-zaehlt" label="Zählt als Arbeitskraft (Prozent)" numeric value={zaehlt} onChange={(e) => setZaehlt(wert(e))} hint="100 = ganz, 0 = zählt nicht, z. B. Leitung" />
      <TextField id="ps-bemerkung" label="Bemerkung (freiwillig)" value={bemerkung} onChange={(e) => setBemerkung(wert(e))} />
      {m ? <Checkbox label="Aktiv (erscheint im Wochenraster und beim Zuteilen)" checked={aktiv} onChange={(e) => setAktiv(haken(e))} /> : null}
    </Dialog>
  );
}

/** Zeiten eines Tages ändern, z. B. früher gehen. */
function ZeitDialog({ e, onClose, onGespeichert }: { e: BesetzungTag; onClose: () => void; onGespeichert: () => void }) {
  const [offen, setOffen] = useState(true);
  const [beginn, setBeginn] = useState(zeitKurz(e.beginn));
  const [ende, setEnde] = useState(zeitKurz(e.ende));
  const [pause, setPause] = useState(String(e.pause_min ?? 0));
  const [bemerkung, setBemerkung] = useState(e.bemerkung ?? "");
  const [fehler, setFehler] = useState<string | null>(null);
  const [speichert, setSpeichert] = useState(false);

  async function speichern() {
    const z = zeitEingabe({ beginn, ende, pause });
    if ("fehler" in z) return setFehler(z.fehler);
    setSpeichert(true);
    setFehler(null);
    const r = await supabase.from("besetzung").update({ ...z, bemerkung: bemerkung.trim() || null }).eq("tag", e.tag!).eq("mitarbeiter_id", e.mitarbeiter_id!).select("tag");
    setSpeichert(false);
    if (r.error) return setFehler(fehlerText(r.error));
    if (!r.data?.length) return setFehler("Nicht gespeichert: keine Berechtigung.");
    onGespeichert();
    setOffen(false);
  }

  return (
    <Dialog
      open={offen}
      id="zeit"
      title={`${e.name}, ${tagKurz(e.tag!)}`}
      meta={e.herleitung ?? undefined}
      onClose={onClose}
      onCancel={(ev) => speichert && ev.preventDefault()}
      actions={
        <>
          <Button onClick={() => setOffen(false)} disabled={speichert}>Abbrechen</Button>
          <Button variant="primary" onClick={speichern} disabled={speichert}>{speichert ? "Wird gespeichert …" : "Speichern"}</Button>
        </>
      }
    >
      {fehler ? <Notice role="alert" title="Nicht gespeichert">{fehler}</Notice> : null}
      <div className="pl-grid-2">
        <TextField id="zt-beginn" label="Von" value={beginn} onChange={(ev) => setBeginn(wert(ev))} placeholder="08:00" />
        <TextField id="zt-ende" label="Bis" value={ende} onChange={(ev) => setEnde(wert(ev))} placeholder="18:00" />
      </div>
      <TextField id="zt-pause" label="Pausen total (Minuten)" numeric value={pause} onChange={(ev) => setPause(wert(ev))} />
      <TextField id="zt-bemerkung" label="Bemerkung (freiwillig)" value={bemerkung} onChange={(ev) => setBemerkung(wert(ev))} />
    </Dialog>
  );
}
