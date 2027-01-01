"use client";

import { useState } from "react";
import Link from "next/link";
import { Button, Card, EmptyState, Notice, SegmentedControl, Select, Skeleton, TextField } from "@/lib/planer";
import { supabase } from "@/lib/supabase";
import { useStufe } from "@/components/Anmeldung";
import { useLagerorte } from "@/components/useLagerorte";
import { useKoeche } from "@/components/inventur/useKoeche";
import { useInventur } from "@/components/inventur/useInventur";
import Beutelzeile from "@/components/inventur/Beutelzeile";
import ProduktDazu from "@/components/inventur/ProduktDazu";
import ZukaufZaehlen from "@/components/inventur/ZukaufZaehlen";
import InventurScan from "@/components/inventur/InventurScan";
import InventurAbschluss from "@/components/inventur/InventurAbschluss";
import { fehlerText } from "@/lib/fehler";
import { formatDatum } from "@/lib/format";
import { anz, fortschritt, kochLesen, kochMerken, positionen, type Inventur, type Listenzeile } from "@/lib/inventur";
import { inventarExcel, type ExcelZeile } from "@/lib/inventur-excel";
import { heuteSchweiz } from "@/lib/lager";
import { alleSeiten } from "@/lib/seiten";
import { darf } from "@/lib/stufe";
import { suchen } from "@/lib/suche";

const OHNE = "ohne";
type Ansicht = { art: "orte" } | { art: "ort"; ort: string } | { art: "scan"; ort: string } | { art: "abschluss" };
const wert = (e: unknown) => (e as { target: HTMLInputElement }).target.value;

export default function InventurSeite() {
  const stufe = useStufe();
  const mitZukauf = stufe !== "scannen";
  const d = useInventur(mitZukauf);
  const { inventur } = d;
  const orte = (useLagerorte() ?? []).filter((o) => o.aktiv);
  const koeche = useKoeche();
  const heute = heuteSchweiz();
  const [ansicht, setAnsicht] = useState<Ansicht>({ art: "orte" });
  const [stichtag, setStichtag] = useState(heute);
  const [kochWahl, setKochWahl] = useState<string | null>(null);
  const [was, setWas] = useState("beutel");
  const [filter, setFilter] = useState("offen");
  const [suche, setSuche] = useState("");
  const [dazu, setDazu] = useState(false);
  const [zielOrt, setZielOrt] = useState("");
  const [laeuft, setLaeuft] = useState(false);
  const [meldung, setMeldung] = useState<string | null>(null);
  // Erst nach dem Laden lesen: beim statischen Aufbau gibt es keinen Speicher.
  const koch = kochWahl ?? (inventur ? kochLesen(heute) : "");

  const zeigen = (a: Ansicht) => {
    setAnsicht(a);
    setSuche("");
    setDazu(false);
    window.scrollTo(0, 0);
  };
  async function starten() {
    setLaeuft(true);
    setMeldung(null);
    const r = await supabase.rpc("inventur_starten", { p_stichtag: stichtag });
    if (r.error) d.setFehler(fehlerText(r.error));
    else await d.laden();
    setLaeuft(false);
  }
  async function excel(i: Inventur) {
    setLaeuft(true);
    try {
      const gebucht = !!i.gebucht_am;
      const [zeilen, summen] = await Promise.all([
        gebucht
          ? alleSeiten<ExcelZeile>((von, bis) => supabase.from("inventur_position").select("*").eq("inventur_id", i.id).order("id").range(von, bis))
          : alleSeiten<Listenzeile>((von, bis) => supabase.from("inventur_liste").select("*").eq("inventur_id", i.id).order("art").order("bezeichnung").order("produkt_id").order("artikel_id").order("einheit").order("inhalt").range(von, bis)),
        supabase.from("inventur_summe").select("*").eq("inventur_id", i.id),
      ]);
      if (summen.error) throw summen.error;
      await inventarExcel({ name: i.name, stichtag: i.stichtag, gebucht }, zeilen, summen.data);
    } catch (e) {
      d.setFehler(fehlerText(e));
    } finally {
      setLaeuft(false);
    }
  }

  if (inventur && ansicht.art === "scan") {
    const ort = ansicht.ort;
    return <InventurScan inventur={inventur.id} onOhneNetz={(s) => d.erfassen({ art: "scan", seriennummer: s })} onFertig={() => { zeigen({ art: "ort", ort }); void d.laden(); }} />;
  }

  const ortName = ansicht.art === "ort" ? (ansicht.ort === OHNE ? "Ohne Lagerort" : orte.find((o) => o.id === ansicht.ort)?.name ?? "Lagerort") : "";
  const titel = !inventur || ansicht.art === "orte" ? "Inventur" : ansicht.art === "abschluss" ? "Inventur abschliessen" : ortName;
  const hinweise = (
    <>
      {d.fehler ? <Notice role="alert" title="Es gab ein Problem">{d.fehler}</Notice> : null}
      {meldung ? <Notice role="status" tone="ok" title="Erledigt">{meldung}</Notice> : null}
      {d.abgelehnt.length ? (
        <>
          <Notice role="alert" title="Nicht übernommen" items={d.abgelehnt} />
          <div className="pl-actions"><Button onClick={d.abgelehntWeg}>Verstanden</Button></div>
        </>
      ) : null}
      {d.wartend.length ? (
        <Notice role="status" title={anz(d.wartend.length, "Eingabe wartet", "Eingaben warten")}>
          Sie sind auf diesem Gerät gespeichert und werden gesendet, sobald es Netz hat.{" "}
          <span className="pl-actions"><Button onClick={() => void d.nachsenden()}>Jetzt senden</Button></span>
        </Notice>
      ) : null}
    </>
  );
  const kopf = (unter: string) => (
    <header className="pl-head">
      <div>
        <div className="pl-crumb"><Link href="/scannen/">Scannen</Link>{titel !== "Inventur" ? " › Inventur" : ""}</div>
        <h1 className="pl-h1">{titel}</h1>
        <div className="pl-sub">{unter}</div>
      </div>
      {inventur && ansicht.art !== "orte" ? <div className="pl-actions"><Button onClick={() => zeigen({ art: "orte" })}>Alle Lagerorte</Button></div> : null}
    </header>
  );

  if (inventur === undefined) return <main className="pl-main">{kopf("Lager zählen")}{hinweise}{d.fehler ? <div className="pl-actions"><Button onClick={() => void d.laden()}>Nochmals laden</Button></div> : <Skeleton variant="karte" label="Inventur wird geladen" />}</main>;

  const frueher = darf(stufe, "preise") && d.letzte.length ? (
    <section>
      <h2 className="pl-section-title">Gebuchte Inventuren</h2>
      {d.letzte.map((i) => (
        <div key={i.id} className="pl-list-row">
          <div className="pl-list-row__titel">{i.name}</div>
          <Button disabled={laeuft} ariaLabel={`${i.name} als Excel`} onClick={() => void excel(i)}>Excel</Button>
        </div>
      ))}
    </section>
  ) : null;

  if (!inventur)
    return (
      <main className="pl-main">
        {kopf("Beutel, Zukauf und Rohware pro Lagerort zählen. Der Bestand ändert sich erst, wenn ein Admin am Schluss bucht.")}
        {hinweise}
        <Card title="Neue Inventur" meta="Mehrere Personen können gleichzeitig zählen, jede an ihrem Gerät.">
          <div className="pl-actions pl-actions--unten">
            <TextField id="inventur-stichtag" type="date" label="Stichtag" value={stichtag} onChange={(e) => setStichtag(wert(e))} />
            <Button variant="primary" disabled={laeuft || !stichtag} onClick={() => void starten()}>Inventur starten</Button>
          </div>
        </Card>
        {frueher}
      </main>
    );

  if (ansicht.art === "abschluss")
    return (
      <main className="pl-main">
        {kopf(`${inventur.name}: Differenzen prüfen, dann buchen.`)}
        {hinweise}
        <InventurAbschluss
          inventur={inventur} stand={d.stand} zukauf={d.zaehlungen.filter((z) => !z.produkt_id).length} wartend={d.wartend.length} admin={stufe === "admin"} onNeu={d.laden}
          onGebucht={(m) => { setMeldung(m); zeigen({ art: "orte" }); void d.laden(); }}
        />
      </main>
    );

  if (ansicht.art === "ort") {
    const ort = ansicht.ort === OHNE ? null : ansicht.ort;
    const ziel = ort ?? zielOrt;
    const alle = positionen(d.stand, d.zaehlungen, ort);
    const f = fortschritt(alle);
    const sichtbar = suchen(filter === "offen" && !suche.trim() ? alle.filter((p) => p.offen) : alle, suche, (p) => [p.produkt, p.code]);
    const zaehlen = (p: { id: string; name: string }, einheit: string, inhalt: number, anzahl: number) =>
      d.erfassen({ art: "beutel", ort: ziel, produkt: p.id, bezeichnung: p.name, einheit, inhalt, anzahl, koch: koch || null });
    const beutel = was === "beutel" || !mitZukauf || ort === null;
    return (
      <main className="pl-main">
        {kopf(`${f.gezaehlt} von ${f.total} Produkten gezählt`)}
        {hinweise}
        {ort === null ? (
          <Select id="inventur-ziel" label="Wo liegen die Beutel?" value={zielOrt} onChange={setZielOrt} hint="Der gewählte Ort wird beim Zählen zum Lagerort des Produkts."
            options={[{ value: "", label: "Bitte wählen" }, ...orte.map((o) => ({ value: o.id, label: o.name }))]} />
        ) : mitZukauf ? (
          <SegmentedControl label="Was zählen" value={was} onChange={setWas} options={[{ value: "beutel", label: "Beutel" }, { value: "zukauf", label: "Zukauf und Rohware" }]} />
        ) : null}
        {beutel ? (
          <>
            <TextField id="inventur-suche" type="search" label="Produkt an diesem Ort suchen" value={suche} onChange={(e) => setSuche(wert(e))} autoComplete="off" />
            <div className="pl-actions">
              <SegmentedControl label="Anzeigen" value={filter} onChange={setFilter} options={[{ value: "offen", label: `Offen (${alle.filter((p) => p.offen).length})` }, { value: "alle", label: `Alle (${alle.length})` }]} />
              <Button onClick={() => zeigen({ art: "scan", ort: ansicht.ort })}>Beutel scannen</Button>
              {ort !== null ? <Button onClick={() => setDazu(true)}>Weiteres Produkt</Button> : null}
            </div>
            {dazu && ort !== null ? <ProduktDazu stand={d.stand} onZaehlen={zaehlen} onFertig={() => setDazu(false)} /> : null}
            {sichtbar.length ? (
              <div>
                {sichtbar.map((p) => (
                  <Beutelzeile key={p.schluessel} p={p} gesperrt={!ziel} onZaehlen={(n) => zaehlen({ id: p.produktId, name: p.produkt }, p.einheit, p.inhalt, n)}
                    onZurueck={() => p.zaehlungId && d.erfassen({ art: "loeschen", ziel: p.zaehlungId })} />
                ))}
              </div>
            ) : (
              <EmptyState title={suche.trim() ? "Nichts gefunden" : alle.length ? "Hier ist alles gezählt" : "Hier liegt laut Planer nichts"} text={ort === null ? undefined : "Liegt noch etwas anderes hier, mit «Weiteres Produkt» zählen."} />
            )}
          </>
        ) : (
          <ZukaufZaehlen key={ansicht.ort} ort={ansicht.ort} artikel={d.artikel} zaehlungen={d.zaehlungen} onZaehlen={(z) => d.erfassen({ art: "zukauf", ort: ansicht.ort, koch: koch || null, ...z })} onLoeschen={(ziel) => d.erfassen({ art: "loeschen", ziel })} />
        )}
      </main>
    );
  }

  const karten = [...orte.map((o) => ({ id: o.id, name: o.name })), { id: OHNE, name: "Ohne Lagerort" }];
  return (
    <main className="pl-main">
      {kopf(`${inventur.name}, Stichtag ${formatDatum(inventur.stichtag)}. Lagerort wählen und zählen.`)}
      {hinweise}
      <Select id="inventur-koch" label="Wer zählt?" value={koch} onChange={(id) => { setKochWahl(id); kochMerken(id, heute); }} hint="Freiwillig. Gilt auf diesem Gerät bis heute Abend."
        options={[{ value: "", label: "Keine Angabe" }, ...koeche.map((k) => ({ value: k.id, label: k.name }))]} />
      <div className="pl-stack">
        {karten.map((o) => {
          const f = fortschritt(positionen(d.stand, d.zaehlungen, o.id === OHNE ? null : o.id));
          const zukauf = d.zaehlungen.filter((z) => !z.produkt_id && z.lagerort_id === o.id).length;
          if (o.id === OHNE && !f.total) return null;
          const text = o.id === OHNE ? `${anz(f.total, "Produkt", "Produkte")} noch ohne festen Ort` : `${f.gezaehlt} von ${f.total} Produkten gezählt${zukauf ? ` · ${zukauf} Zukauf` : ""}`;
          return (
            <Card key={o.id} title={o.name} meta={text} actions={<Button variant={f.total > f.gezaehlt ? "primary" : "secondary"} ariaLabel={`${o.name} zählen`} onClick={() => { setFilter(window.innerWidth >= 700 ? "alle" : "offen"); zeigen({ art: "ort", ort: o.id }); }}>Zählen</Button>} />
          );
        })}
      </div>
      <div className="pl-actions">
        <Button variant="primary" onClick={() => { void d.laden(); zeigen({ art: "abschluss" }); }}>Abschliessen</Button>
        {darf(stufe, "preise") ? <Button disabled={laeuft} onClick={() => void excel(inventur)}>Excel (Entwurf)</Button> : null}
      </div>
      {frueher}
    </main>
  );
}
