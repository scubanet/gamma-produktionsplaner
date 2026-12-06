"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button, Card, Checkbox, DataTable, Dialog, EmptyState, Notice, Select, Skeleton, StatusPill, TextField } from "@/lib/planer";
import { supabase } from "@/lib/supabase";
import { alleSeiten } from "@/lib/seiten";
import { formatDatum, formatZahl } from "@/lib/format";
import { useStufe } from "@/components/Anmeldung";
import { darf } from "@/lib/stufe";
import {
  OHNE, fehlerText, filtern, formAus, herkunftText, heuteZuerich, preisText, speichernDaten,
  type ArtikelForm, type Filter, type PreisZeile,
} from "@/lib/preisliste";

type Lieferant = { id: string; name: string };
type Verlauf = { gueltig_ab: string; preis_pro_einheit: number; quelle: string | null };

/** Mehr Zeilen machen die Seite am iPad träge; die Suche grenzt ein. */
const MAX_ZEILEN = 200;

const wert = (e: unknown) => (e as { target: HTMLInputElement }).target.value;
const checked = (e: unknown) => (e as { target: HTMLInputElement }).target.checked;

async function laden(): Promise<{ zeilen: PreisZeile[]; lieferanten: Lieferant[] }> {
  const [zeilen, l] = await Promise.all([
    alleSeiten<PreisZeile>((von, bis) => supabase.from("preisliste").select("*").order("name").order("id").range(von, bis)),
    supabase.from("lieferant").select("id, name").order("name"),
  ]);
  if (l.error) throw l.error;
  return { zeilen, lieferanten: l.data ?? [] };
}

export default function Preisliste() {
  const planen = darf(useStufe(), "planen");
  const [daten, setDaten] = useState<{ zeilen: PreisZeile[]; lieferanten: Lieferant[] } | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [meldung, setMeldung] = useState("");
  // Lieferant aus der Adresse (?lieferant=…), z.B. von der Seite Lieferanten. Geschützte Seiten rendern erst nach der Anmeldung im Browser.
  const [filter, setFilter] = useState<Filter>(() => ({
    suche: "",
    lieferant: typeof window === "undefined" ? "" : new URLSearchParams(window.location.search).get("lieferant") ?? "",
    inaktive: false,
  }));
  const [form, setForm] = useState<ArtikelForm | null>(null);
  const [verlauf, setVerlauf] = useState<Verlauf[] | null>(null);
  const [formFehler, setFormFehler] = useState<string | null>(null);
  const [offen, setOffen] = useState(false);
  const [speichert, setSpeichert] = useState(false);
  const meldungRef = useRef<HTMLParagraphElement>(null);
  const anfrage = useRef(0);

  const neuLaden = useCallback(() => {
    const nr = ++anfrage.current;
    return laden().then(
      (d) => {
        if (nr === anfrage.current) setDaten(d);
      },
      (e: Error) => {
        if (nr === anfrage.current) setFehler(`Preisliste nicht geladen: ${fehlerText(e)}`);
      },
    );
  }, []);

  useEffect(() => {
    neuLaden();
  }, [neuLaden]);

  const treffer = useMemo(() => (daten ? filtern(daten.zeilen, filter) : []), [daten, filter]);
  const ohnePreis = treffer.filter((z) => z.preis_pro_einheit === null).length;

  const melden = (text: string) => {
    setFehler(null);
    setMeldung(text);
    requestAnimationFrame(() => meldungRef.current?.focus());
  };

  async function oeffnen(z: PreisZeile | null) {
    setForm(formAus(z, heuteZuerich()));
    // Neuer Artikel: Lieferant aus dem Filter vorschlagen.
    if (!z && filter.lieferant && filter.lieferant !== OHNE) setForm((f) => (f ? { ...f, lieferantId: filter.lieferant } : f));
    setFormFehler(null);
    setVerlauf(null);
    setOffen(true);
    if (z?.id) {
      const r = await supabase.from("artikel_preis").select("gueltig_ab, preis_pro_einheit, quelle").eq("artikel_id", z.id).order("gueltig_ab", { ascending: false });
      setVerlauf(r.error ? [] : r.data);
    }
  }

  async function speichern() {
    if (!form) return;
    const heute = heuteZuerich();
    const r = speichernDaten(form, heute);
    if ("fehler" in r) return setFormFehler(r.fehler);
    setSpeichert(true);
    let id = form.id;
    const a = id
      ? await supabase.from("artikel").update(r.daten.artikel).eq("id", id)
      : await supabase.from("artikel").insert(r.daten.artikel).select("id").single();
    if (a.error) {
      setSpeichert(false);
      return setFormFehler(fehlerText(a.error));
    }
    if (!id) id = (a.data as { id: string }).id;
    if (r.daten.preis) {
      // Gleicher Tag nochmals: korrigiert den Eintrag dieses Tages. Sonst neuer Eintrag im Verlauf.
      const p = await supabase.from("artikel_preis").upsert({ artikel_id: id, ...r.daten.preis }, { onConflict: "artikel_id,gueltig_ab" });
      if (p.error) {
        setSpeichert(false);
        // Der Artikel ist gespeichert; ab jetzt Bearbeiten statt neu anlegen.
        setForm({ ...form, id });
        return setFormFehler(`Artikel gespeichert, Preis nicht: ${fehlerText(p.error)}`);
      }
    }
    setSpeichert(false);
    setOffen(false);
    await neuLaden();
    melden(r.daten.preis ? `${r.daten.artikel.name}: neuer Preis ${preisText(r.daten.preis.preis_pro_einheit, r.daten.artikel.einheit ?? null)} gespeichert.` : `${r.daten.artikel.name} gespeichert.`);
  }

  const set = (teil: Partial<ArtikelForm>) => {
    setFormFehler(null);
    setForm((f) => (f ? { ...f, ...teil } : f));
  };

  const lieferantOptionen = (daten?.lieferanten ?? []).map((l) => ({ value: l.id, label: l.name }));
  const gezeigt = treffer.slice(0, MAX_ZEILEN);

  return (
    <>
      <header className="pl-head">
        <div>
          <div className="pl-crumb">
            <a href="/einkauf/">Einkauf</a>
          </div>
          <h1 className="pl-h1">Preisliste</h1>
        </div>
        {planen ? (
          <div className="pl-actions">
            <Button variant="primary" onClick={() => oeffnen(null)}>Artikel erfassen</Button>
          </div>
        ) : null}
      </header>

      {fehler ? <Notice role="alert" title="Fehler">{fehler}</Notice> : null}
      <p className="pl-small" role="status" tabIndex={-1} ref={meldungRef}>{meldung}</p>

      <Card title="Artikel suchen">
        <div className="pl-grid-3">
          <TextField id="pl-suche" type="search" label="Artikel, Artikelnummer oder Lieferant" value={filter.suche} onChange={(e) => setFilter({ ...filter, suche: wert(e) })} />
          <Select
            id="pl-lieferant"
            label="Lieferant"
            value={filter.lieferant}
            onChange={(v) => setFilter({ ...filter, lieferant: v })}
            options={[{ value: "", label: "Alle Lieferanten" }, ...lieferantOptionen, { value: OHNE, label: "[ohne Lieferant]" }]}
          />
          <Checkbox label="auch inaktive Artikel zeigen" checked={filter.inaktive} onChange={(e) => setFilter({ ...filter, inaktive: checked(e) })} />
        </div>
      </Card>

      <Card
        title="Artikel"
        meta={
          daten
            ? `${formatZahl(treffer.length)} Artikel${ohnePreis ? `, ${formatZahl(ohnePreis)} ohne Preis` : ""}. Ein neuer Preis ersetzt den alten nicht, er kommt mit Datum dazu; Kalkulationen rechnen mit dem jüngsten.`
            : undefined
        }
      >
        {daten ? (
          treffer.length ? (
            <>
              <DataTable
                columns={[
                  { key: "name", label: "Artikel", subKey: "nummer" },
                  { key: "lieferant", label: "Lieferant" },
                  { key: "preis", label: "Preis", numeric: true, subKey: "herkunft" },
                  { key: "status", label: "Status", render: (r) => (r.aktiv ? null : <StatusPill status="neutral">inaktiv</StatusPill>) },
                  ...(planen
                    ? [{
                        key: "aktion",
                        label: <span className="pl-sr">Aktionen</span>,
                        render: (r: Record<string, unknown>) => (
                          <Button ariaLabel={`${r.name as string}: Preis ändern oder bearbeiten`} onClick={() => oeffnen(r.z as PreisZeile)}>
                            Bearbeiten
                          </Button>
                        ),
                      }]
                    : []),
                ]}
                rows={gezeigt.map((z) => ({
                  id: z.id,
                  z,
                  name: z.name,
                  nummer: z.artikelnummer ? `Art.-Nr. ${z.artikelnummer}` : undefined,
                  lieferant: z.lieferant ?? "[Lieferant]",
                  preis: preisText(z.preis_pro_einheit, z.einheit),
                  herkunft: herkunftText(z) || undefined,
                  aktiv: z.aktiv !== false,
                }))}
              />
              {treffer.length > MAX_ZEILEN ? (
                <p className="pl-small">Es werden die ersten {MAX_ZEILEN} von {formatZahl(treffer.length)} Artikeln gezeigt. Suche oder Lieferant grenzen ein.</p>
              ) : null}
            </>
          ) : (
            <EmptyState
              title="Kein Artikel gefunden"
              text="Andere Suche oder anderen Lieferanten wählen."
              {...(planen ? { actionLabel: "Neuen Artikel erfassen", icon: "plus" as const, onAction: () => oeffnen(null) } : {})}
            />
          )
        ) : fehler ? (
          <p className="pl-muted" role="status">Keine Daten.</p>
        ) : (
          <Skeleton variant="zeile" label="Preisliste wird geladen" />
        )}
      </Card>

      <Dialog
        open={offen}
        id="preisliste-artikel"
        title={form?.id ? form.name : "Artikel erfassen"}
        onClose={() => setOffen(false)}
        onCancel={(e) => speichert && e.preventDefault()}
        actions={
          <>
            <Button onClick={() => setOffen(false)} disabled={speichert}>Abbrechen</Button>
            <Button variant="primary" onClick={speichern} disabled={speichert}>{speichert ? "Wird gespeichert …" : "Speichern"}</Button>
          </>
        }
      >
        {form ? (
          <>
            <div className="pl-grid-2">
              <TextField id="a-preis" numeric label="Preis in CHF pro Einheit" value={form.preis} onChange={(e) => set({ preis: wert(e) })} placeholder="[Preis]" hint="z.B. 12.50" />
              <TextField
                id="a-gueltig"
                type="date"
                label="Gültig ab"
                value={form.gueltigAb}
                onChange={(e) => set({ gueltigAb: wert(e) })}
                hint={form.bisherGueltigAb ? `Aktueller Preis gilt seit ${formatDatum(form.bisherGueltigAb)}.` : "Heute oder früher."}
              />
              <TextField id="a-quelle" label="Woher kommt der Preis?" value={form.quelle} onChange={(e) => set({ quelle: wert(e) })} placeholder="von Hand" hint="z.B. Bianchi Offerte, Rechnung 4711" />
              <TextField id="a-name" label="Bezeichnung" value={form.name} onChange={(e) => set({ name: wert(e) })} />
              <TextField id="a-nummer" label="Artikelnummer" value={form.artikelnummer} onChange={(e) => set({ artikelnummer: wert(e) })} hint="Nummer beim Lieferanten" />
              <TextField id="a-einheit" label="Einheit" value={form.einheit} onChange={(e) => set({ einheit: wert(e) })} hint="Preis gilt pro Einheit: kg, l, Stk, Schale, Flasche …" />
              <Select
                id="a-lieferant"
                label="Lieferant"
                value={form.lieferantId}
                onChange={(v) => set({ lieferantId: v })}
                options={[{ value: "", label: "[Lieferant]" }, ...lieferantOptionen]}
              />
            </div>
            <Checkbox label="aktiv (inaktive Artikel stehen nicht mehr zur Auswahl)" checked={form.aktiv} onChange={(e) => set({ aktiv: checked(e) })} />
            {form.id ? (
              <div>
                <h3 className="pl-section-title">Bisherige Preise</h3>
                {verlauf === null ? (
                  <Skeleton variant="zeile" label="Preise werden geladen" />
                ) : verlauf.length ? (
                  <ul className="pl-small">
                    {verlauf.map((v) => (
                      <li key={v.gueltig_ab}>
                        {formatDatum(v.gueltig_ab)}: {preisText(v.preis_pro_einheit, form.einheit || null)}
                        {v.quelle ? ` · ${v.quelle}` : ""}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="pl-small">Noch kein Preis erfasst.</p>
                )}
              </div>
            ) : null}
            {formFehler ? <Notice role="alert" title="Nicht gespeichert">{formFehler}</Notice> : null}
          </>
        ) : null}
      </Dialog>
    </>
  );
}
