"use client";

import { useMemo, useState } from "react";
import { Button, Card, EmptyState, ItemList, TextField } from "@/lib/planer";
import { suchen } from "@/lib/suche";
import { zahlDeCh } from "@/lib/format";
import { zahlLesen, type Artikel, type Zaehlung } from "@/lib/inventur";

const wert = (e: unknown) => (e as { target: HTMLInputElement }).target.value;
const zahl = (n: number) => zahlDeCh(n, { maximumFractionDigits: 3 });
type Wahl = { id: string | null; name: string; einheit: string };

/** Zukauf und Rohware an einem Ort: Artikel suchen, Anzahl × Inhalt; was nicht in der Preisliste steht, mit eigenem Namen. */
export default function ZukaufZaehlen({ ort, artikel, zaehlungen, onZaehlen, onLoeschen }: {
  ort: string; artikel: Artikel[]; zaehlungen: Zaehlung[];
  onZaehlen: (z: { artikel: string | null; bezeichnung: string; einheit: string; anzahl: number; inhalt: number }) => void;
  onLoeschen: (id: string) => void;
}) {
  const [suche, setSuche] = useState("");
  const [wahl, setWahl] = useState<Wahl | null>(null);
  const [anzahl, setAnzahl] = useState("");
  const [inhalt, setInhalt] = useState("1");
  const hier = zaehlungen.filter((z) => !z.produkt_id && z.lagerort_id === ort);
  const gezaehlt = new Set(hier.map((z) => z.artikel_id));
  const ueblich = artikel.filter((a) => a.lagerort_id === ort && !gezaehlt.has(a.id));
  const treffer = useMemo(() => (suche.trim().length < 2 ? [] : suchen(artikel, suche, (a) => [a.name, a.artikelnummer]).slice(0, 12)), [artikel, suche]);
  const waehlen = (w: Wahl | null) => {
    setWahl(w);
    setAnzahl("");
    setInhalt("1");
  };
  const punkte = (l: Artikel[]) => l.map((a) => ({ id: a.id, label: a.name, sub: [a.einheit, a.artikelnummer].filter(Boolean).join(" · ") }));
  const ausListe = (id: string) => {
    const a = artikel.find((x) => x.id === id);
    waehlen(a ? { id: a.id, name: a.name, einheit: a.einheit ?? "" } : null);
  };
  const n = zahlLesen(anzahl);
  const i = zahlLesen(inhalt);
  const gueltig = !!wahl && !!wahl.name.trim() && !!wahl.einheit.trim() && n !== null && !!i;

  return (
    <div className="pl-stack">
      {wahl ? (
        <Card title={wahl.id ? wahl.name : "Nicht in der Preisliste"} meta={wahl.id ? `Einheit ${wahl.einheit}` : "Kommt ohne Preis auf die Inventarliste."} actions={<Button onClick={() => waehlen(null)}>Abbrechen</Button>}>
          <form className="pl-stack" onSubmit={(e) => {
            e.preventDefault();
            if (!gueltig || n === null || !i) return;
            onZaehlen({ artikel: wahl.id, bezeichnung: wahl.name.trim(), einheit: wahl.einheit.trim(), anzahl: n, inhalt: i });
            waehlen(null);
            setSuche("");
          }}>
            {wahl.id ? null : (
              <>
                <TextField id="zukauf-name" label="Bezeichnung" value={wahl.name} onChange={(e) => setWahl({ ...wahl, name: wert(e) })} autoComplete="off" />
                <TextField id="zukauf-einheit" label="Einheit" value={wahl.einheit} onChange={(e) => setWahl({ ...wahl, einheit: wert(e) })} autoComplete="off" hint="z.B. kg, l, Stk, Sack" />
              </>
            )}
            <TextField id="zukauf-anzahl" label="Anzahl" numeric value={anzahl} onChange={(e) => setAnzahl(wert(e))} autoComplete="off" hint="Angebrochenes als Teil, z.B. 2.5" />
            <TextField id="zukauf-inhalt" label={`Inhalt pro Gebinde${wahl.einheit ? ` in ${wahl.einheit}` : ""}`} numeric value={inhalt} onChange={(e) => setInhalt(wert(e))} autoComplete="off" hint="z.B. 5 für einen Sack zu 5 kg. Bei 1 zählt die Anzahl direkt." />
            <div className="pl-actions">
              <Button variant="primary" type="submit" disabled={!gueltig}>{gueltig && n !== null && i ? `${zahl(n * i)} ${wahl.einheit} speichern` : "Speichern"}</Button>
            </div>
          </form>
        </Card>
      ) : (
        <>
          <TextField id="zukauf-suche" type="search" label="Artikel suchen" value={suche} onChange={(e) => setSuche(wert(e))} autoComplete="off" hint="Name oder Artikelnummer, mindestens 2 Zeichen" />
          {treffer.length ? <ItemList label="Artikel" groups={[{ items: punkte(treffer) }]} onSelect={ausListe} /> : null}
          {suche.trim().length >= 2 ? (
            <div className="pl-actions"><Button onClick={() => waehlen({ id: null, name: suche.trim(), einheit: "" })}>Nicht in der Liste: selber eintragen</Button></div>
          ) : ueblich.length ? (
            <ItemList label="Hier üblich" groups={[{ title: "Hier üblich, noch nicht gezählt", items: punkte(ueblich) }]} onSelect={ausListe} />
          ) : null}
        </>
      )}
      <h2 className="pl-section-title">Hier gezählt <span className="pl-section-title__zahl">{hier.length}</span></h2>
      {hier.length ? (
        <div>
          {[...hier].reverse().map((z) => (
            <div key={z.id} className="pl-list-row">
              <div className="pl-list-row__titel">
                {z.bezeichnung}
                <div className="pl-sub">{z.inhalt === 1 ? `${zahl(z.anzahl)} ${z.einheit}` : `${zahl(z.anzahl)} × ${zahl(z.inhalt)} = ${zahl(z.menge ?? z.anzahl * z.inhalt)} ${z.einheit}`}{z.wartet ? " · wartet auf Netz" : ""}</div>
              </div>
              <Button ariaLabel={`${z.bezeichnung} löschen`} onClick={() => onLoeschen(z.id)}>Löschen</Button>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState title="Noch nichts gezählt" text="Artikel suchen und die Menge eintragen." />
      )}
    </div>
  );
}
