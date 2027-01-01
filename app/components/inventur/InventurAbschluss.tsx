"use client";

import { useState, type ReactNode } from "react";
import { Button, Card, Dialog, Notice, TextField } from "@/lib/planer";
import { supabase } from "@/lib/supabase";
import { fehlerText } from "@/lib/fehler";
import { formatMengeLesbar, formatZahl } from "@/lib/format";
import { abschluss, anz, zahlLesen, type BeutelStand, type Inventur } from "@/lib/inventur";

type Gebucht = { zurueck: number; fehlt: number; abgelaufen: number; ohne_etikett: number };
const summe = (l: BeutelStand[], f: "fehlt" | "ohne_etikett" | "gefunden" | "abgelaufen" | "soll") => l.reduce((s, b) => s + (b[f] ?? 0), 0);

function Gruppe({ titel, text, zeilen, wert }: { titel: string; text: string; zeilen: BeutelStand[]; wert: (b: BeutelStand) => ReactNode }) {
  if (!zeilen.length) return null;
  return (
    <details className="pl-details" open={zeilen.length <= 12}>
      <summary>{`${titel} (${formatZahl(zeilen.length)})`}</summary>
      <p className="pl-small">{text}</p>
      {zeilen.map((b) => (
        <div key={`${b.produkt_id}|${b.einheit}|${b.inhalt}`} className="pl-list-row">
          <div className="pl-list-row__titel">
            {b.produkt}
            <div className="pl-sub">{[formatMengeLesbar(b.inhalt, b.einheit), b.orte].filter(Boolean).join(" · ")}</div>
          </div>
          <span>{wert(b)}</span>
        </div>
      ))}
    </details>
  );
}

/** Beutelgewicht, das nicht stimmen kann (über 25 kg oder l): vor dem Buchen richtigstellen. */
function Groesse({ b, inventur, admin, onFertig }: { b: BeutelStand; inventur: string; admin: boolean; onFertig: () => Promise<void> }) {
  const [text, setText] = useState("");
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const neu = zahlLesen(text);
  const id = `groesse-${b.produkt_id}-${b.inhalt}`;
  return (
    <Card title={b.produkt} meta={`${formatZahl(b.soll ?? 0)} Beutel zu ${formatMengeLesbar(b.inhalt, b.einheit)} im System`}>
      {fehler ? <Notice role="alert" title="Nicht korrigiert">{fehler}</Notice> : null}
      {admin ? (
        <form className="pl-actions pl-actions--unten" onSubmit={async (e) => {
          e.preventDefault();
          if (!neu || laeuft) return;
          setLaeuft(true);
          const r = await supabase.rpc("inventur_groesse_korrigieren", { p_inventur: inventur, p_produkt: b.produkt_id ?? "", p_einheit: b.einheit ?? "", p_alt: b.inhalt ?? 0, p_neu: neu });
          if (r.error) setFehler(fehlerText(r.error));
          else await onFertig();
          setLaeuft(false);
        }}>
          <TextField id={id} label={`Richtiger Inhalt pro Beutel in ${b.einheit}`} numeric value={text} onChange={(e) => setText((e as { target: HTMLInputElement }).target.value)} autoComplete="off" hint="Das gedruckte Etikett ändert sich dadurch nicht." />
          <Button type="submit" disabled={!neu || laeuft} ariaLabel={`${b.produkt}: Inhalt korrigieren`}>Korrigieren</Button>
        </form>
      ) : <p className="pl-small">Korrigieren kann nur ein Admin.</p>}
    </Card>
  );
}

export default function InventurAbschluss({ inventur, stand, zukauf, wartend, admin, onNeu, onGebucht }: {
  inventur: Inventur; stand: BeutelStand[]; zukauf: number; wartend: number; admin: boolean; onNeu: () => Promise<void>; onGebucht: (meldung: string) => void;
}) {
  const [frage, setFrage] = useState<"buchen" | "verwerfen" | null>(null);
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const a = abschluss(stand);
  const nichts = !zukauf && stand.every((b) => b.gezaehlt === null);

  async function ausfuehren() {
    setLaeuft(true);
    setFehler(null);
    const r = frage === "buchen" ? await supabase.rpc("inventur_buchen", { p_inventur: inventur.id }) : await supabase.rpc("inventur_verwerfen", { p_inventur: inventur.id });
    setLaeuft(false);
    setFrage(null);
    if (r.error) return setFehler(fehlerText(r.error));
    if (frage === "verwerfen") return onGebucht(`${inventur.name} ist verworfen. Am Bestand hat sich nichts geändert.`);
    const g = r.data as unknown as Gebucht;
    onGebucht(`${inventur.name} ist gebucht: ${g.fehlt} fehlende und ${g.abgelaufen} abgelaufene Beutel ausgebucht, ${g.zurueck} gefundene zurück im Lager${g.ohne_etikett ? `, ${g.ohne_etikett} ohne Etikett (im Planer unter Lager einlagern)` : ""}.`);
  }

  return (
    <div className="pl-stack">
      {fehler ? <Notice role="alert" title="Nicht gebucht">{fehler}</Notice> : null}
      {wartend ? <Notice role="alert" title={`${anz(wartend, "Eingabe ist", "Eingaben sind")} noch nicht gesendet`}>Gebucht werden kann, sobald dieses Gerät Netz hat und alles gesendet ist.</Notice> : null}
      <Notice role="status" tone="ok" title={anz(a.stimmt, "Position stimmt", "Positionen stimmen")} items={[
        ...(a.nichtGezaehlt.length ? [`Nicht gezählt: ${anz(a.nichtGezaehlt.length, "Position", "Positionen")} mit ${formatZahl(summe(a.nichtGezaehlt, "soll"))} Beuteln. Das bleibt im Bestand, wie es ist.`] : []),
        ...(zukauf ? [`Zukauf und Rohware: ${anz(zukauf, "Eintrag", "Einträge")}. Sie kommen auf die Inventarliste; einen Bestand führt der Planer dafür nicht.`] : []),
      ]} />
      {a.groesse.length ? (
        <>
          <h2 className="pl-section-title">Beutelgewicht prüfen <span className="pl-section-title__zahl">{a.groesse.length}</span></h2>
          {a.groesse.map((b) => <Groesse key={`${b.produkt_id}|${b.inhalt}`} b={b} inventur={inventur.id} admin={admin} onFertig={onNeu} />)}
        </>
      ) : null}
      <Gruppe titel="Unvollständig" text="Weniger gezählt als im System, aber am üblichen Lagerort noch nicht gezählt. Wird nicht ausgebucht." zeilen={a.unvollstaendig} wert={(b) => `${b.gezaehlt} von ${b.soll}`} />
      <Gruppe titel="Weniger als im System" text="Die fehlenden Beutel werden ausgebucht, die ältesten zuerst; gescannte bleiben." zeilen={a.weniger} wert={(b) => `${b.gezaehlt} statt ${b.soll}, ${b.fehlt} fehlen`} />
      <Gruppe titel="Mehr als im System" text="Diese Beutel haben im Planer keinen Eintrag. Beutel mit Etikett scannen, die anderen nachher unter Lager einlagern." zeilen={a.mehr} wert={(b) => `${b.gezaehlt} statt ${b.soll}, ${b.ohne_etikett} zu viel`} />
      <Gruppe titel="Wieder gefunden" text="Waren ausgebucht und sind gescannt. Sie kommen zurück ins Lager." zeilen={a.gefunden} wert={(b) => `${b.gefunden}`} />
      <Gruppe titel="Abgelaufen" text="Werden beim Buchen entsorgt und zählen nicht zum Warenwert." zeilen={a.abgelaufen} wert={(b) => `${b.abgelaufen}`} />
      <Gruppe titel="Seit dem Zählen bewegt" text="Hier wurde nach dem Zählen gepackt, eingelagert oder ausgebucht. Im Zweifel nochmals zählen." zeilen={a.bewegt} wert={(b) => `gezählt ${b.gezaehlt}`} />
      {admin ? (
        <div className="pl-actions">
          <Button variant="primary" disabled={laeuft || nichts || wartend > 0} onClick={() => setFrage("buchen")}>Inventur buchen</Button>
          <Button disabled={laeuft} onClick={() => setFrage("verwerfen")}>Inventur verwerfen</Button>
        </div>
      ) : <Notice role="status" tone="info" title="Buchen macht ein Admin">Alles Gezählte ist gespeichert.</Notice>}
      <Dialog
        open={frage !== null}
        id="inventur-frage"
        title={frage === "buchen" ? `${inventur.name} buchen?` : `${inventur.name} verwerfen?`}
        onClose={() => setFrage(null)}
        actions={
          <>
            <Button onClick={() => setFrage(null)}>Abbrechen</Button>
            <Button variant="primary" disabled={laeuft} onClick={() => void ausfuehren()}>{frage === "buchen" ? "Buchen" : "Verwerfen"}</Button>
          </>
        }
      >
        {frage === "buchen"
          ? `${formatZahl(summe(a.weniger, "fehlt"))} fehlende Beutel werden ausgebucht, abgelaufene von gezählten Positionen entsorgt, ${formatZahl(summe(a.gefunden, "gefunden"))} gefundene kommen zurück. Danach lässt sich in dieser Inventur nichts mehr ändern.`
          : "Alle Zählungen dieser Inventur gelten nicht mehr. Am Bestand ändert sich nichts."}
      </Dialog>
    </div>
  );
}
