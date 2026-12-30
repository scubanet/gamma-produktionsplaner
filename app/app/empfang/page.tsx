"use client";

// Empfang ohne Anmeldung (Entscheid Dominik 30.12.2026): QR-Code am Rollwagen oder an der Palette scannen, was fehlt antippen,
// bestätigen. Liest und schreibt nur über empfang_lesen und empfang_melden: ein Ladungsträger, keine Preise.
import { useEffect, useState } from "react";
import { BILDMARKE, BILDMARKE_MONO, Brand, Button, EmptyState, Notice, Skeleton, StatusPill, TextField } from "@/lib/planer";
import { supabase } from "@/lib/supabase";
import { fehlerText } from "@/lib/fehler";
import { formatDatum, formatZahl } from "@/lib/format";
import { empfangKnopf, empfangSchluessel, empfangSuche, gesamtgewicht, inhaltText, lagerungText, type Empfang } from "@/lib/lieferung";

const wert = (e: unknown) => (e as { target: HTMLInputElement }).target.value;
const uhrzeit = (iso: string) => new Intl.DateTimeFormat("de-CH", { timeZone: "Europe/Zurich", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
const fehltAus = (e: Empfang) => new Set([...e.kisten.filter((k) => k.fehlt).map((k) => k.code), ...e.lose.filter((l) => l.fehlt).map((l) => l.position)]);

export default function EmpfangSeite() {
  const [schluessel, setSchluessel] = useState<string | null>(null);
  const [e, setE] = useState<Empfang | null | undefined>(undefined);
  const [fehlt, setFehlt] = useState<Set<string>>(new Set());
  const [geaendert, setGeaendert] = useState(false);
  const [suche, setSuche] = useState("");
  const [name, setName] = useState("");
  const [fehler, setFehler] = useState<string | null>(null);
  const [laeuft, setLaeuft] = useState(false);

  useEffect(() => {
    const lesen = () => {
      const s = empfangSchluessel(window.location.hash);
      setSchluessel(s);
      setFehler(null);
      if (!s) return setE(null);
      setE(undefined);
      supabase.rpc("empfang_lesen", { p_token: s }).then(
        (r) => {
          if (r.error) return setFehler(fehlerText(r.error));
          const neu = r.data as unknown as Empfang | null;
          setE(neu);
          setGeaendert(false);
          setFehlt(neu ? fehltAus(neu) : new Set());
        },
        (x: Error) => setFehler(fehlerText(x)),
      );
    };
    lesen();
    // Zweiten Wagen gescannt, während die Seite offen ist: nur der Teil hinter # ändert sich.
    window.addEventListener("hashchange", lesen);
    return () => window.removeEventListener("hashchange", lesen);
  }, []);

  const wechseln = (id: string) => {
    setGeaendert(true);
    setFehlt((alt) => {
      const neu = new Set(alt);
      if (!neu.delete(id)) neu.add(id);
      return neu;
    });
  };

  async function bestaetigen() {
    if (!e || !schluessel) return;
    setLaeuft(true);
    setFehler(null);
    try {
      const r = await supabase.rpc("empfang_melden", {
        p_token: schluessel, p_name: name,
        p_kisten: e.kisten.filter((k) => fehlt.has(k.code)).map((k) => k.code),
        p_positionen: e.lose.filter((l) => fehlt.has(l.position)).map((l) => l.position),
      });
      if (r.error) return setFehler(`Nicht gespeichert: ${fehlerText(r.error)}`);
      const neu = r.data as unknown as Empfang;
      setE(neu);
      setFehlt(fehltAus(neu));
      setGeaendert(false);
    } catch (x) {
      setFehler(`Nicht gespeichert: ${fehlerText(x as Error)}`);
    } finally {
      setLaeuft(false);
    }
  }

  const sicht = e ? empfangSuche(e, suche) : null;
  return (
    <div className="pl-root">
      <main className="pl-empfang">
        <Brand src={BILDMARKE} mono={BILDMARKE_MONO} product="Empfang" />
        {e === undefined ? (fehler ? <Notice role="alert" title="Nicht geladen">{fehler}</Notice> : <Skeleton variant="karte" label="Lieferung wird geladen" />) : null}
        {e === null ? <EmptyState title="Code nicht gültig" text="Den QR-Code am Rollwagen oder an der Palette nochmals scannen. Er gilt bis 14 Tage nach der Lieferung. Zum Prüfen geht auch die Packliste auf Papier." /> : null}
        {e && sicht ? (
          <>
            <header>
              <p className="pl-small">{[e.ort, formatDatum(e.datum)].filter(Boolean).join(" · ")}</p>
              <h1 className="pl-h1">{e.titel}</h1>
              <p>{[e.kisten.length ? `${formatZahl(e.kisten.length)} ${e.kisten.length === 1 ? "Kiste" : "Kisten"}` : "", e.lose.length ? `${formatZahl(e.lose.length)} lose` : "", gesamtgewicht({ ...e, art: e.titel.startsWith("Palette") ? "palette" : "rollwagen" })].filter(Boolean).join(" · ")}</p>
            </header>
            {e.empfangen_am && !geaendert ? <Notice role="status" title={`Bestätigt am ${uhrzeit(e.empfangen_am)}${e.empfangen_von ? `, ${e.empfangen_von}` : ""}`}>{fehlt.size ? "Was fehlt, ist der Küche gemeldet. Doch noch gefunden: antippen und nochmals bestätigen." : "Alles da, danke."}</Notice> : null}
            {fehler ? <Notice role="alert" title="Fehler">{fehler}</Notice> : null}
            {e.empfangen_am && !geaendert ? null : (
              <>
                <TextField id="empfang-name" label="Dein Name (freiwillig)" autoComplete="name" value={name} onChange={(x) => setName(wert(x).slice(0, 60))} />
                <Button variant="primary" disabled={laeuft} onClick={() => void bestaetigen()}>{laeuft ? "Wird gespeichert …" : empfangKnopf(e, fehlt)}</Button>
                <p className="pl-small">Fehlt etwas? Unten antippen, dann bestätigen. Die Küche bekommt eine Meldung.</p>
              </>
            )}
            <TextField id="empfang-suche" type="search" label="Produkt suchen: wo ist was?" value={suche} onChange={(x) => setSuche(wert(x))} />
            <div>
              {sicht.kisten.map((k) => (
                <button key={k.code} type="button" className="pl-empfang__zeile" aria-pressed={fehlt.has(k.code)} onClick={() => wechseln(k.code)}>
                  <span>
                    <b>{k.titel}</b>
                    {k.inhalt.map((i) => <span key={`${i.name}-${i.einheit}`}><br />{i.name} <span className="pl-small">{inhaltText(i)}</span></span>)}
                    {fehlt.has(k.code) ? <><br /><b>fehlt</b></> : null}
                  </span>
                  {k.lagerung ? <StatusPill status={k.lagerung === "tk" ? "info" : "ok"}>{lagerungText(k.lagerung)}</StatusPill> : null}
                </button>
              ))}
              {sicht.lose.map((l) => (
                <button key={l.position} type="button" className="pl-empfang__zeile" aria-pressed={fehlt.has(l.position)} onClick={() => wechseln(l.position)}>
                  <span><b>{l.name}</b><br /><span className="pl-small">{inhaltText(l)}</span>{fehlt.has(l.position) ? <><br /><b>fehlt</b></> : null}</span>
                  {l.tk ? <StatusPill status="info">TK</StatusPill> : null}
                </button>
              ))}
              {!sicht.kisten.length && !sicht.lose.length ? <p>{`«${suche}» ist nicht auf ${e.titel}.`}</p> : null}
            </div>
          </>
        ) : null}
      </main>
    </div>
  );
}
