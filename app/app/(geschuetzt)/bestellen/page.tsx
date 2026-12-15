"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button, Card, Dialog, EmptyState, Notice, Select, Skeleton, TextField } from "@/lib/planer";
import { supabase } from "@/lib/supabase";
import { alleSeiten } from "@/lib/seiten";
import { fehlerText } from "@/lib/fehler";
import { formatDatum } from "@/lib/format";
import { heuteZuerich } from "@/lib/kleinanlass";
import { kuerzelLesen, kuerzelMerken } from "@/lib/kuerzel";
import { KuerzelFeld } from "@/components/KuerzelFeld";
import { useBestaetigen } from "@/components/Bestaetigen";
import {
  abgehaktBereinigen, abgehaktLesen, abgehaktMerken, zuBestellen, bestellschlussHinweis, bestellwegLabel, katalogTreffer, kopierText, leeresFormular, mailLink, mengeLesen, mengeText, nachLieferant, positionDaten, shopLink,
  type BestellLieferant, type Bestellung, type KatalogArtikel, type Position, type PositionFormular,
} from "@/lib/bestellen";

const wert = (e: unknown) => (e as { target: HTMLInputElement }).target.value;
const HISTORIE_TAGE = 14;
const anzahl = (n: number) => (n === 1 ? "1 Position" : `${n} Positionen`);

type Daten = {
  lieferanten: BestellLieferant[];
  offen: Position[];
  katalog: KatalogArtikel[];
  bestellungen: Bestellung[];
  bestellt: Position[];
  personen: Map<string, string>;
  darf: boolean;
};

async function laden(): Promise<Daten> {
  const seit = new Date(Date.now() - HISTORIE_TAGE * 86_400_000).toISOString();
  const [l, offen, katalog, b, p, d] = await Promise.all([
    supabase.from("lieferant").select("id, name, bestellweg, shop_url, email, telefon, liefertage, bestellschluss_stunde, aktiv").order("name"),
    supabase.from("bestell_position").select("*").is("bestellung_id", null).order("erfasst_am"),
    alleSeiten<KatalogArtikel>((von, bis) => supabase.from("artikel").select("id, name, artikelnummer, einheit, lieferant_id").eq("aktiv", true).order("name").order("id").range(von, bis)),
    supabase.from("bestellung").select("*").is("zurueckgenommen_am", null).gte("bestellt_am", seit).order("bestellt_am", { ascending: false }),
    supabase.rpc("bestell_personen"),
    supabase.rpc("darf_bestellen"),
  ]);
  for (const r of [l, offen, b, d]) if (r.error) throw r.error;
  const ids = (b.data ?? []).map((x) => x.id);
  const bestellt = ids.length ? await supabase.from("bestell_position").select("*").in("bestellung_id", ids).order("erfasst_am") : { data: [], error: null };
  if (bestellt.error) throw bestellt.error;
  return {
    lieferanten: l.data ?? [],
    offen: offen.data ?? [],
    katalog,
    bestellungen: b.data ?? [],
    bestellt: bestellt.data ?? [],
    personen: new Map((p.data ?? []).map((x) => [x.id, x.name])),
    darf: d.data === true,
  };
}

export default function Bestellen() {
  const heute = heuteZuerich();
  const [daten, setDaten] = useState<Daten | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [meldung, setMeldung] = useState("");
  const meldungRef = useRef<HTMLParagraphElement>(null);
  const [kuerzel, setKuerzel] = useState(() => (typeof window === "undefined" ? "" : kuerzelLesen(heute)));
  const [form, setForm] = useState<PositionFormular>(leeresFormular);
  const [formFehler, setFormFehler] = useState<string | null>(null);
  const [speichert, setSpeichert] = useState(false);
  const [bearbeiten, setBearbeiten] = useState<Position | null>(null);
  const [fragen, rueckfrage] = useBestaetigen();
  const [abgehakt, setAbgehakt] = useState<Set<string>>(() => (typeof window === "undefined" ? new Set() : abgehaktLesen()));

  function abhaken(id: string, an: boolean) {
    setAbgehakt((alt) => {
      const neu = new Set(alt);
      if (an) neu.add(id);
      else neu.delete(id);
      abgehaktMerken(neu);
      return neu;
    });
  }

  const neuLaden = useCallback(
    () =>
      laden().then(
        (d) => {
          setDaten(d);
          setFehler(null);
          // Häkchen von Positionen, die inzwischen bestellt oder entfernt sind, fallen weg.
          setAbgehakt((alt) => {
            const neu = abgehaktBereinigen(alt, d.offen);
            if (neu.size === alt.size) return alt;
            abgehaktMerken(neu);
            return neu;
          });
        },
        (e: Error) => setFehler(fehlerText(e)),
      ),
    [],
  );
  useEffect(() => {
    const start = window.setTimeout(() => void neuLaden(), 0);
    // Andere in der Küche setzen laufend Produkte auf die Liste.
    const t = window.setInterval(() => void neuLaden(), 60_000);
    return () => {
      window.clearTimeout(start);
      window.clearInterval(t);
    };
  }, [neuLaden]);

  const melden = (text: string) => {
    setMeldung(text);
    requestAnimationFrame(() => meldungRef.current?.focus());
  };

  const aktive = useMemo(() => (daten?.lieferanten ?? []).filter((l) => l.aktiv), [daten]);
  const treffer = useMemo(() => (form.artikel ? [] : katalogTreffer(daten?.katalog ?? [], form.bezeichnung)), [daten, form.artikel, form.bezeichnung]);
  const gruppen = useMemo(() => nachLieferant(daten?.offen ?? [], daten?.lieferanten ?? []), [daten]);
  const lieferantOptionen = [{ value: "", label: "Noch offen" }, ...aktive.map((l) => ({ value: l.id, label: l.name }))];

  async function hinzufuegen() {
    const r = positionDaten(form, kuerzel);
    if ("fehler" in r) return setFormFehler(r.fehler);
    setSpeichert(true);
    const q = await supabase.from("bestell_position").insert(r.daten).select("*").single();
    setSpeichert(false);
    if (q.error) return setFormFehler(fehlerText(q.error));
    setFormFehler(null);
    setForm(leeresFormular());
    setDaten((d) => (d ? { ...d, offen: [...d.offen, q.data] } : d));
    melden(`${q.data.bezeichnung} steht auf der Bestellliste.`);
  }

  async function kopieren(positionen: Position[], name: string) {
    try {
      await navigator.clipboard.writeText(kopierText(positionen));
      melden(`Liste für ${name} kopiert (${anzahl(positionen.length)}). Im Shop einfügen oder abtippen.`);
    } catch {
      melden("Kopieren ging nicht. Die Liste steht unten zum Abschreiben.");
    }
  }

  async function bestellen(l: BestellLieferant | null, positionen: Position[]) {
    const r = await supabase.rpc("bestellen", { p_lieferant: l?.id ?? (null as unknown as string), p_positionen: positionen.map((p) => p.id) });
    if (r.error) {
      melden(`Nicht bestellt: ${fehlerText(r.error)}`);
      return;
    }
    melden(`Bei ${l?.name ?? "[Lieferant]"} als bestellt markiert (${anzahl(positionen.length)}).`);
    await neuLaden();
  }

  async function zuruecknehmen(b: Bestellung) {
    const r = await supabase.rpc("bestellung_zuruecknehmen", { p_bestellung: b.id });
    if (r.error) return melden(`Nicht zurückgenommen: ${fehlerText(r.error)}`);
    melden(`Bestellung bei ${b.lieferant} zurückgenommen. Die Positionen stehen wieder auf der Liste.`);
    await neuLaden();
  }

  const darf = daten?.darf ?? false;
  const wer = (p: Position) => [p.kuerzel, p.erfasst_von ? daten?.personen.get(p.erfasst_von) : null].filter(Boolean).join(" · ");

  function zeile(p: Position, mitAendern: boolean) {
    const info = [p.artikelnummer ? `Art. ${p.artikelnummer}` : null, p.bemerkung, wer(p) || null].filter(Boolean) as string[];
    // Abhaken nur auf der offenen Liste und für alle, die bestellen dürfen.
    const hakbar = mitAendern && darf;
    const haken = hakbar && abgehakt.has(p.id);
    return (
      <div key={p.id} className={haken ? "pl-pass pl-pass--erledigt" : "pl-pass"}>
        <div className="pl-pass__haken">
          {hakbar ? (
            <label className="pl-pass__kaestchen">
              <input type="checkbox" checked={haken} onChange={(e) => abhaken(p.id, e.target.checked)} aria-label={haken ? `${p.bezeichnung}: Häkchen entfernen` : `${p.bezeichnung}: abhaken`} />
            </label>
          ) : null}
          <span className="pl-pass__text">
            <span className="pl-pass__name">{p.bezeichnung}</span>
            {info.length ? <span className="pl-pass__lager">{info.map((t, i) => <span key={i}>{t}</span>)}</span> : null}
          </span>
          <span className="pl-pass__menge">{mengeText(p)}</span>
        </div>
        {mitAendern ? (
          <button type="button" className="pl-pass__rezept" onClick={() => setBearbeiten(p)} aria-label={`${p.bezeichnung} ändern`}>
            Ändern
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <>
      <header className="pl-head">
        <div>
          <div className="pl-crumb">Produktion Hünenberg</div>
          <h1 className="pl-h1">Bestellen</h1>
          <div className="pl-sub">Alle in der Küche setzen Produkte auf die Liste. Am Ende des Tages bestellt, wer freigeschaltet ist, pro Lieferant.</div>
        </div>
      </header>
      <p className="pl-small" role="status" tabIndex={-1} ref={meldungRef}>{meldung}</p>
      {fehler ? <Notice role="alert" title="Bestellliste nicht geladen">{fehler}</Notice> : null}

      <section aria-labelledby="auflisten">
        <h2 className="pl-section-title" id="auflisten">Auf die Liste setzen</h2>
        {formFehler ? <Notice role="alert" title="Nicht gespeichert">{formFehler}</Notice> : null}
        <form
          className="pl-grid-2"
          onSubmit={(ev) => {
            ev.preventDefault();
            void hinzufuegen();
          }}
        >
          <TextField
            id="bestellen-was"
            type="search"
            label="Was?"
            value={form.artikel?.name ?? form.bezeichnung}
            autoComplete="off"
            placeholder="z.B. Rahm 35 % oder Zitronen"
            hint={form.artikel ? `Aus dem Katalog${form.artikel.artikelnummer ? `, Art. ${form.artikel.artikelnummer}` : ""}. Tippen, um frei einzugeben.` : "Katalog durchsuchen oder frei eintippen."}
            onChange={(e) => setForm({ ...form, bezeichnung: wert(e), artikel: null })}
          />
          <TextField id="bestellen-menge" numeric label="Menge (freiwillig)" value={form.menge} onChange={(e) => setForm({ ...form, menge: wert(e) })} hint="Leer lassen, wenn noch offen." />
          <TextField id="bestellen-einheit" label="Einheit" value={form.einheit} onChange={(e) => setForm({ ...form, einheit: wert(e) })} placeholder="kg, l, Stk, Karton" />
          <Select id="bestellen-lieferant" label="Lieferant" value={form.lieferant} onChange={(v) => setForm({ ...form, lieferant: v })} options={lieferantOptionen} />
          <TextField id="bestellen-bemerkung" label="Bemerkung (freiwillig)" value={form.bemerkung} onChange={(e) => setForm({ ...form, bemerkung: wert(e) })} placeholder="z.B. Bio, für Freitag" />
          <KuerzelFeld id="bestellen-kuerzel" wert={kuerzel} onChange={(k) => { setKuerzel(k); kuerzelMerken(k, heute); }} />
          <div className="pl-actions">
            <Button type="submit" icon="plus" disabled={speichert || !(form.artikel || form.bezeichnung.trim())}>{speichert ? "Wird gespeichert …" : "Auf die Liste"}</Button>
          </div>
        </form>
        {treffer.length ? (
          <div aria-label="Treffer im Katalog">
            {treffer.map((a) => (
              <div key={a.id} className="pl-pass">
                <div className="pl-pass__haken">
                  <span className="pl-pass__text">
                    <span className="pl-pass__name">{a.name}</span>
                    <span className="pl-pass__lager">{[a.artikelnummer ? `Art. ${a.artikelnummer}` : null, a.einheit].filter(Boolean).map((t, i) => <span key={i}>{t}</span>)}</span>
                  </span>
                </div>
                <button
                  type="button"
                  className="pl-pass__rezept"
                  aria-label={`${a.name} wählen`}
                  onClick={() => setForm({ ...form, artikel: a, einheit: form.einheit || a.einheit || "", lieferant: form.lieferant || a.lieferant_id || "" })}
                >
                  Wählen
                </button>
              </div>
            ))}
          </div>
        ) : null}
      </section>

      <section aria-labelledby="offen">
        <h2 className="pl-section-title" id="offen">Bestellliste{daten ? ` · ${daten.offen.length} offen` : ""}</h2>
        {!daten && !fehler ? <Skeleton variant="zeile" rows={4} label="Bestellliste wird geladen" /> : null}
        {daten && !gruppen.length ? <EmptyState title="Nichts auf der Liste" text="Was fehlt, oben eintragen. Es steht dann hier, nach Lieferant geordnet." /> : null}
        {gruppen.map((g) => {
          const l = g.lieferant;
          const name = l?.name ?? "[Lieferant]";
          const shop = shopLink(l?.shop_url);
          const mail = l ? mailLink(l, g.positionen, heute) : null;
          const hinweis = l ? bestellschlussHinweis(l, new Date()) : null;
          const auswahl = zuBestellen(g.positionen, abgehakt);
          const rest = g.positionen.length - auswahl.positionen.length;
          return (
            <Card
              key={l?.id ?? "ohne"}
              title={name}
              meta={[l ? bestellwegLabel(l.bestellweg) : "Lieferant noch offen: bei der Position «Ändern»", hinweis, anzahl(g.positionen.length), auswahl.nurAbgehakt ? `${auswahl.positionen.length} abgehakt` : null].filter(Boolean).join(" · ")}
              actions={
                <span className="pl-actions">
                  <Button onClick={() => void kopieren(g.positionen, name)}>Kopieren</Button>
                  {shop ? <Button href={shop}>Shop öffnen</Button> : null}
                  {mail ? <Button href={mail}>Mail vorbereiten</Button> : null}
                  {darf ? (
                    <Button
                      variant="primary"
                     
                      onClick={() =>
                        fragen({
                          titel: `Bei ${name} bestellt?`,
                          text: auswahl.nurAbgehakt
                            ? `Die ${anzahl(auswahl.positionen.length)} mit Häkchen gehen in die Historie. ${rest === 1 ? "1 Position ohne Häkchen bleibt" : `${rest} Positionen ohne Häkchen bleiben`} auf der Liste. Verklickt: heute noch «Zurücknehmen».`
                            : `Alle ${anzahl(g.positionen.length)} gehen von der Liste in die Historie. Nur einen Teil bestellt: vorher die bestellten abhaken. Verklickt: heute noch «Zurücknehmen».`,
                          bestaetigen: "Bestellt",
                          aktion: () => bestellen(l, auswahl.positionen),
                        })
                      }
                    >
                      {auswahl.nurAbgehakt ? `Bestellt (${auswahl.positionen.length})` : "Bestellt"}
                    </Button>
                  ) : null}
                </span>
              }
            >
              {g.positionen.map((p) => zeile(p, true))}
            </Card>
          );
        })}
        {daten && gruppen.length && darf ? <p className="pl-small">Beim Bestellen im Shop jede Position abhaken, sobald sie im Warenkorb ist. «Bestellt» nimmt dann nur die abgehakten von der Liste; ohne Häkchen alle. Die Häkchen gelten auf diesem Gerät.</p> : null}
        {daten && gruppen.length && !darf ? <p className="pl-small">Bestellen (Knopf «Bestellt») dürfen Admins und freigeschaltete Personen. Auflisten und Ändern dürfen alle.</p> : null}
      </section>

      <section aria-labelledby="historie">
        <h2 className="pl-section-title" id="historie">Bestellt, letzte {HISTORIE_TAGE} Tage</h2>
        {daten && !daten.bestellungen.length ? <p className="pl-muted">Noch nichts bestellt.</p> : null}
        {(daten?.bestellungen ?? []).map((b) => {
          const ps = (daten?.bestellt ?? []).filter((p) => p.bestellung_id === b.id);
          const von = b.bestellt_von ? daten?.personen.get(b.bestellt_von) : null;
          const zeit = new Date(b.bestellt_am);
          const vonHeute = heuteZuerich(zeit) === heute;
          return (
            <Card
              key={b.id}
              title={b.lieferant}
              meta={[`${formatDatum(heuteZuerich(zeit))}, ${zeit.toLocaleTimeString("de-CH", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Zurich" })}`, von ? `von ${von}` : null, b.bestellweg ? bestellwegLabel(b.bestellweg) : null, anzahl(ps.length)].filter(Boolean).join(" · ")}
              actions={
                darf && vonHeute ? (
                  <Button onClick={() => fragen({ titel: `Bestellung bei ${b.lieferant} zurücknehmen?`, text: "Die Positionen stehen danach wieder offen auf der Liste.", bestaetigen: "Zurücknehmen", aktion: () => zuruecknehmen(b) })}>
                    Zurücknehmen
                  </Button>
                ) : undefined
              }
            >
              {ps.map((p) => zeile(p, false))}
            </Card>
          );
        })}
      </section>

      {bearbeiten ? (
        <PositionDialog
          key={bearbeiten.id}
          position={bearbeiten}
          lieferantOptionen={lieferantOptionen}
          onClose={() => setBearbeiten(null)}
          onGeaendert={(neu) => setDaten((d) => (d ? { ...d, offen: neu ? d.offen.map((x) => (x.id === neu.id ? neu : x)) : d.offen.filter((x) => x.id !== bearbeiten.id) } : d))}
          onMeldung={melden}
        />
      ) : null}
      {rueckfrage}
    </>
  );
}

/** Offene Position ändern oder von der Liste nehmen. onGeaendert(null) nach dem Löschen. */
function PositionDialog({ position, lieferantOptionen, onClose, onGeaendert, onMeldung }: {
  position: Position;
  lieferantOptionen: { value: string; label: string }[];
  onClose: () => void;
  onGeaendert: (neu: Position | null) => void;
  onMeldung: (text: string) => void;
}) {
  const [offen, setOffen] = useState(true);
  const [menge, setMenge] = useState(position.menge === null ? "" : String(Number(position.menge)).replace(".", ","));
  const [einheit, setEinheit] = useState(position.einheit ?? "");
  const [lieferant, setLieferant] = useState(position.lieferant_id ?? "");
  const [bemerkung, setBemerkung] = useState(position.bemerkung ?? "");
  const [fehler, setFehler] = useState<string | null>(null);
  const [speichert, setSpeichert] = useState(false);
  const [fragen, rueckfrage] = useBestaetigen();

  async function speichern() {
    const m = mengeLesen(menge);
    if (m === undefined) return setFehler("Menge: Zahl grösser als 0, z.B. 2 oder 1,5. Leer lassen, wenn noch offen.");
    setSpeichert(true);
    const r = await supabase
      .from("bestell_position")
      .update({ menge: m, einheit: einheit.trim() || null, lieferant_id: lieferant || null, bemerkung: bemerkung.trim() || null })
      .eq("id", position.id)
      .select("*");
    setSpeichert(false);
    if (r.error) return setFehler(fehlerText(r.error));
    if (!r.data.length) return setFehler("Nicht gespeichert: Die Position ist inzwischen bestellt, oder nur wer sie erfasst hat und wer bestellen darf, kann sie ändern.");
    onGeaendert(r.data[0]);
    onMeldung(`${position.bezeichnung} geändert.`);
    setOffen(false);
  }

  async function loeschen() {
    const r = await supabase.from("bestell_position").delete().eq("id", position.id).select("id");
    if (r.error) return setFehler(fehlerText(r.error));
    if (!r.data.length) return setFehler("Nicht entfernt: Die Position ist inzwischen bestellt, oder nur wer sie erfasst hat und wer bestellen darf, kann sie entfernen.");
    onGeaendert(null);
    onMeldung(`${position.bezeichnung} von der Liste genommen.`);
    setOffen(false);
  }

  return (
    <>
      <Dialog
        open={offen}
        id="bestellen-aendern"
        title={position.bezeichnung}
        meta={position.artikelnummer ? `Art. ${position.artikelnummer}` : undefined}
        onClose={onClose}
        onCancel={(ev) => speichert && ev.preventDefault()}
        actions={
          <>
            <Button onClick={() => fragen({ titel: "Von der Liste nehmen?", text: position.bezeichnung, bestaetigen: "Entfernen", aktion: loeschen })} disabled={speichert}>Entfernen</Button>
            <Button onClick={() => setOffen(false)} disabled={speichert}>Abbrechen</Button>
            <Button variant="primary" onClick={speichern} disabled={speichert}>{speichert ? "Wird gespeichert …" : "Speichern"}</Button>
          </>
        }
      >
        {fehler ? <Notice role="alert" title="Nicht gespeichert">{fehler}</Notice> : null}
        <TextField id="bestellen-aendern-menge" numeric label="Menge" value={menge} onChange={(e) => setMenge(wert(e))} hint="Leer lassen, wenn noch offen." />
        <TextField id="bestellen-aendern-einheit" label="Einheit" value={einheit} onChange={(e) => setEinheit(wert(e))} />
        <Select id="bestellen-aendern-lieferant" label="Lieferant" value={lieferant} onChange={setLieferant} options={lieferantOptionen} />
        <TextField id="bestellen-aendern-bemerkung" label="Bemerkung" value={bemerkung} onChange={(e) => setBemerkung(wert(e))} />
      </Dialog>
      {rueckfrage}
    </>
  );
}
