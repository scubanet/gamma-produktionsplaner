"use client";

import { useCallback, useEffect, useState } from "react";
import { Button, Dialog, Notice, Select, TextField } from "@/lib/planer";
import { supabase } from "@/lib/supabase";
import { fehlerText } from "@/lib/fehler";
import { aufgabePruefen, aufteilen, fuerNamePruefen, einteilen, faelligHinweis, zuweisungText, type Aufgabe, type Person } from "@/lib/aufgaben";
import { useBestaetigen } from "@/components/Bestaetigen";

const wertAus = (e: unknown) => (e as { target: HTMLInputElement }).target.value;
/** Wahl «Für»: Person ohne Zugang, Name von Hand (z. B. Freelancer). */
const NAME = "name";

type Props = {
  /** Tag der Liste (fällig bis und mit diesem Tag). */
  tag: string;
  heute: string;
  /** Kürzel am Gerät; wird beim Abhaken mitgespeichert, ist hier aber nicht Pflicht. */
  kuerzel: string;
  onMeldung: (text: string, art: "ok" | "fehler") => void;
};

/**
 * «Meine Aufgaben» auf «Heute»: persönliche Aufgaben des angemeldeten Zugangs (Tabelle persoenliche_aufgabe).
 * Jeder sieht nur seine eigenen; auf dem gemeinsamen Küchenzugang sind es die Aufgaben dieses Zugangs. Nicht im Druck.
 * Zugeklappt auf eine Zeile mit der Anzahl offener (22.12.2026), damit die Tagesliste zuerst kommt.
 */
export function MeineAufgaben({ tag, heute, kuerzel, onMeldung }: Props) {
  const [liste, setListe] = useState<Aufgabe[] | undefined>(undefined);
  const [fehler, setFehler] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [faellig, setFaellig] = useState("");
  const [speichert, setSpeichert] = useState(false);
  const [bearbeiten, setBearbeiten] = useState<Aufgabe | null>(null);
  const [spaeterOffen, setSpaeterOffen] = useState(false);
  const [personen, setPersonen] = useState<Person[]>([]);
  const [fuer, setFuer] = useState("");
  const [fuerName, setFuerName] = useState("");
  const ich = personen.find((p) => p.ich)?.id ?? null;

  const laden = useCallback(async () => {
    // Offene und die der letzten zwei Tage erledigten; angezeigt werden nur die heute erledigten.
    const seit = new Date(Date.now() - 2 * 86_400_000).toISOString();
    const r = await supabase.from("persoenliche_aufgabe").select("*").or(`erledigt_am.is.null,erledigt_am.gte.${seit}`);
    if (r.error) return setFehler(fehlerText(r.error));
    setFehler(null);
    setListe(r.data);
  }, []);

  useEffect(() => {
    supabase.rpc("aufgabe_personen").then((r) => {
      if (!r.error) setPersonen(r.data);
    });
  }, []);

  useEffect(() => {
    const start = window.setTimeout(() => void laden(), 0);
    const t = window.setInterval(() => void laden(), 60_000);
    return () => {
      window.clearTimeout(start);
      window.clearInterval(t);
    };
  }, [laden]);

  async function hinzufuegen() {
    const p = aufgabePruefen(text, faellig);
    if ("fehler" in p) return setFehler(p.fehler);
    const n = fuerNamePruefen(fuer === NAME ? fuerName : "");
    if ("fehler" in n) return setFehler(n.fehler);
    if (fuer === NAME && !n.fuer_name) return setFehler("Bitte den Namen eintragen, für wen die Aufgabe ist.");
    setSpeichert(true);
    const r = await supabase.from("persoenliche_aufgabe").insert({ ...p, ...n, ...(fuer && fuer !== NAME ? { user_id: fuer } : {}) }).select("*").single();
    setSpeichert(false);
    if (r.error) return setFehler(fehlerText(r.error));
    setFehler(null);
    setText("");
    setFaellig("");
    setListe((l) => [...(l ?? []), r.data]);
    onMeldung(n.fuer_name ? `Aufgabe für ${n.fuer_name} notiert.` : fuer ? `Aufgabe an ${personen.find((x) => x.id === fuer)?.name ?? "[Person]"} vergeben.` : `Aufgabe «${r.data.text}» notiert.`, "ok");
    setFuer("");
    setFuerName("");
  }

  async function abhaken(a: Aufgabe, an: boolean) {
    const erledigt_am = an ? new Date().toISOString() : null;
    setListe((l) => l?.map((x) => (x.id === a.id ? { ...x, erledigt_am } : x)));
    const r = await supabase.from("persoenliche_aufgabe").update({ erledigt_am, kuerzel: an ? kuerzel || null : null }).eq("id", a.id).select("id");
    if (r.error) {
      setListe((l) => l?.map((x) => (x.id === a.id ? a : x)));
      return onMeldung(`${a.text}: nicht gespeichert (${fehlerText(r.error)})`, "fehler");
    }
    onMeldung(an ? `${a.text}: erledigt.` : `${a.text}: wieder offen.`, "ok");
  }

  const { eigene, vergeben } = aufteilen(liste ?? [], ich);
  const e = einteilen(eigene, tag, heute);
  const v = einteilen(vergeben, tag, heute);
  const andere = personen.filter((p) => !p.ich);
  /** Nur wer die Aufgabe notiert hat, kann sie einer anderen Person geben. */
  const erstellt = (a: Aufgabe) => !ich || !a.erstellt_von || a.erstellt_von === ich;

  function zeile(a: Aufgabe) {
    const fertig = !!a.erledigt_am;
    const hinweis = [zuweisungText(a, ich, personen), fertig ? (a.kuerzel ? `erledigt · ${a.kuerzel}` : "erledigt") : faelligHinweis(a, tag)].filter(Boolean).join(" · ");
    return (
      <div key={a.id} className={fertig ? "pl-pass pl-pass--erledigt" : "pl-pass"}>
        <div className="pl-pass__haken">
          <label className="pl-pass__kaestchen">
            <input type="checkbox" checked={fertig} onChange={(ev) => abhaken(a, ev.target.checked)} aria-label={fertig ? `${a.text}: zurücknehmen` : `${a.text}: abhaken`} />
          </label>
          <span className="pl-pass__text">
            <span className="pl-pass__name">{a.text}</span>
            {hinweis ? <span className="pl-pass__lager"><span>{hinweis}</span></span> : null}
          </span>
        </div>
        <button type="button" className="pl-pass__rezept" onClick={() => setBearbeiten(a)} aria-label={`${a.text} ändern`}>
          Ändern
        </button>
      </div>
    );
  }

  return (
    <div className="pl-print-hide">
    {fehler ? <Notice role="alert" title="Meine Aufgaben">{fehler}</Notice> : null}
    <details className="pl-details">
      <summary>Meine Aufgaben{liste ? ` · ${e.faellig.length} offen` : ""}</summary>
      <form
        className="pl-grid-2"
        onSubmit={(ev) => {
          ev.preventDefault();
          void hinzufuegen();
        }}
      >
        <TextField id="aufgabe-text" label="Neue Aufgabe" value={text} onChange={(ev) => setText(wertAus(ev))} placeholder="z.B. Mit David das Karottentatar besprechen" />
        <TextField id="aufgabe-faellig" type="date" label="Fällig am (freiwillig)" value={faellig} onChange={(ev) => setFaellig(wertAus(ev))} />
        <Select
          id="aufgabe-fuer"
          label="Für"
          value={fuer}
          onChange={setFuer}
          options={[{ value: "", label: "Mich" }, ...andere.map((p) => ({ value: p.id, label: p.name })), { value: NAME, label: "Person ohne Zugang (Name eintragen)" }]}
        />
        {fuer === NAME ? (
          <TextField id="aufgabe-fuer-name" label="Name" value={fuerName} onChange={(ev) => setFuerName(wertAus(ev))} placeholder="z.B. David" hint="Die Aufgabe bleibt bei dir, mit «für …»." />
        ) : null}
        <div className="pl-actions">
          <Button type="submit" icon="plus" disabled={speichert || !text.trim()}>{speichert ? "Wird gespeichert …" : "Hinzufügen"}</Button>
        </div>
      </form>
      {liste && !e.faellig.length && !e.erledigt.length ? <p className="pl-muted">Keine offenen Aufgaben für {tag === heute ? "heute" : "diesen Tag"}.</p> : null}
      {e.faellig.map(zeile)}
      {e.erledigt.map(zeile)}
      {e.spaeter.length ? (
        <>
          <div className="pl-actions">
            <Button onClick={() => setSpaeterOffen((o) => !o)}>{spaeterOffen ? "Spätere ausblenden" : `Später fällig (${e.spaeter.length}) zeigen`}</Button>
          </div>
          {spaeterOffen ? e.spaeter.map(zeile) : null}
        </>
      ) : null}
      {v.faellig.length + v.spaeter.length + v.erledigt.length ? (
        <>
          <h3 className="pl-section-title">Von mir vergeben · {v.faellig.length + v.spaeter.length} offen</h3>
          {[...v.faellig, ...v.spaeter, ...v.erledigt].map(zeile)}
        </>
      ) : null}
      <p className="pl-small">Nur du siehst diese Aufgaben (auf einem gemeinsamen Zugang alle, die ihn benutzen); vergebene sehen du und die Person, bei der sie stehen. Sie erscheinen nicht im Druck.</p>
      {bearbeiten ? (
        <AufgabeDialog
          key={bearbeiten.id}
          aufgabe={bearbeiten}
          personen={erstellt(bearbeiten) ? personen : []}
          onClose={() => setBearbeiten(null)}
          onGeaendert={(neu) => setListe((l) => (neu ? l?.map((x) => (x.id === neu.id ? neu : x)) : l?.filter((x) => x.id !== bearbeiten.id)))}
          onMeldung={onMeldung}
        />
      ) : null}
    </details>
    </div>
  );
}

/** Aufgabe ändern oder löschen. onGeaendert(null) nach dem Löschen. */
function AufgabeDialog({ aufgabe, personen, onClose, onGeaendert, onMeldung }: { aufgabe: Aufgabe; personen: Person[]; onClose: () => void; onGeaendert: (neu: Aufgabe | null) => void; onMeldung: Props["onMeldung"] }) {
  const [offen, setOffen] = useState(true);
  const [text, setText] = useState(aufgabe.text);
  const [faellig, setFaellig] = useState(aufgabe.faellig_am ?? "");
  const [fuer, setFuer] = useState(aufgabe.user_id);
  const [fuerName, setFuerName] = useState(aufgabe.fuer_name ?? "");
  const [fehler, setFehler] = useState<string | null>(null);
  const [speichert, setSpeichert] = useState(false);
  const [fragen, rueckfrage] = useBestaetigen();

  async function speichern() {
    const p = aufgabePruefen(text, faellig);
    if ("fehler" in p) return setFehler(p.fehler);
    setSpeichert(true);
    const n = fuerNamePruefen(fuerName);
    if ("fehler" in n) return setFehler(n.fehler);
    const r = await supabase.from("persoenliche_aufgabe").update(personen.length ? { ...p, ...n, user_id: fuer } : p).eq("id", aufgabe.id).select("*").single();
    setSpeichert(false);
    if (r.error) return setFehler(fehlerText(r.error));
    onGeaendert(r.data);
    setOffen(false);
  }

  async function loeschen() {
    const r = await supabase.from("persoenliche_aufgabe").delete().eq("id", aufgabe.id).select("id");
    if (r.error) return setFehler(fehlerText(r.error));
    onGeaendert(null);
    onMeldung(`Aufgabe «${aufgabe.text}» gelöscht.`, "ok");
    setOffen(false);
  }

  return (
    <>
      <Dialog
        open={offen}
        id="aufgabe-aendern"
        title="Aufgabe ändern"
        onClose={onClose}
        onCancel={(ev) => speichert && ev.preventDefault()}
        actions={
          <>
            <Button onClick={() => fragen({ titel: "Aufgabe löschen?", text: aufgabe.text, bestaetigen: "Löschen", aktion: loeschen })} disabled={speichert}>Löschen</Button>
            <Button onClick={() => setOffen(false)} disabled={speichert}>Abbrechen</Button>
            <Button variant="primary" onClick={speichern} disabled={speichert}>{speichert ? "Wird gespeichert …" : "Speichern"}</Button>
          </>
        }
      >
        {fehler ? <Notice role="alert" title="Nicht gespeichert">{fehler}</Notice> : null}
        <TextField id="aufgabe-aendern-text" label="Aufgabe" multiline rows={3} value={text} onChange={(ev) => setText(wertAus(ev))} />
        <TextField id="aufgabe-aendern-faellig" type="date" label="Fällig am (freiwillig)" value={faellig} onChange={(ev) => setFaellig(wertAus(ev))} hint="Leer lassen: steht, bis sie erledigt ist." />
        {personen.length > 1 ? (
          <Select id="aufgabe-aendern-fuer" label="Für" value={fuer} onChange={setFuer} options={personen.map((p) => ({ value: p.id, label: p.ich ? `Mich (${p.name})` : p.name }))} />
        ) : null}
        {personen.length ? (
          <TextField id="aufgabe-aendern-fuer-name" label="Für Person ohne Zugang (freiwillig)" value={fuerName} onChange={(ev) => setFuerName(wertAus(ev))} placeholder="z.B. David" />
        ) : null}
      </Dialog>
      {rueckfrage}
    </>
  );
}
