"use client";

import { useEffect, useState } from "react";
import { Button, Checkbox, Dialog, Notice, Select, Skeleton, TextField } from "@/lib/planer";
import { supabase } from "@/lib/supabase";
import { formatDatum } from "@/lib/format";
import { fehlerText, formAus, heuteZuerich, preisText, speichernDaten, type ArtikelForm, type PreisZeile } from "@/lib/preisliste";

type Lieferant = { id: string; name: string };
type Verlauf = { gueltig_ab: string; preis_pro_einheit: number; quelle: string | null };

const wert = (e: unknown) => (e as { target: HTMLInputElement }).target.value;
const checked = (e: unknown) => (e as { target: HTMLInputElement }).target.checked;

/**
 * Artikel erfassen oder bearbeiten: Preis (neuer Eintrag im Verlauf), Bezeichnung, Nummer, Einheit, Lieferant.
 * Gebraucht in Einkauf › Preisliste und Einkauf › Für morgen (Wunsch Dominik 16.12.2026: Preis und Lieferant direkt
 * auf der Einkaufsliste ergänzen). zeile = null: neuer Artikel. Nur rendern, solange offen, mit key pro Artikel.
 */
export function ArtikelBearbeiten({ zeile, lieferanten, vorschlagLieferant, onClose, onGespeichert }: {
  zeile: PreisZeile | null;
  lieferanten: Lieferant[];
  /** Neuer Artikel: Lieferant vorschlagen (z.B. aus dem Filter). */
  vorschlagLieferant?: string;
  onClose: () => void;
  onGespeichert: (text: string) => void;
}) {
  // Der Aufrufer zeigt den Dialog nur, solange er offen ist (mit key pro Artikel): das Formular startet aus der Zeile.
  const [form, setForm] = useState<ArtikelForm | null>(() => {
    const f = formAus(zeile, heuteZuerich());
    return !zeile && vorschlagLieferant ? { ...f, lieferantId: vorschlagLieferant } : f;
  });
  const [verlauf, setVerlauf] = useState<Verlauf[] | null>(zeile?.id ? null : []);
  const [formFehler, setFormFehler] = useState<string | null>(null);
  const [speichert, setSpeichert] = useState(false);

  useEffect(() => {
    if (!zeile?.id) return;
    let gilt = true;
    supabase
      .from("artikel_preis")
      .select("gueltig_ab, preis_pro_einheit, quelle")
      .eq("artikel_id", zeile.id)
      .order("gueltig_ab", { ascending: false })
      .then((r) => {
        if (gilt) setVerlauf(r.error ? [] : r.data);
      });
    return () => {
      gilt = false;
    };
  }, [zeile?.id]);

  async function speichern() {
    if (!form) return;
    const r = speichernDaten(form, heuteZuerich());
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
    onGespeichert(r.daten.preis ? `${r.daten.artikel.name}: neuer Preis ${preisText(r.daten.preis.preis_pro_einheit, r.daten.artikel.einheit ?? null)} gespeichert.` : `${r.daten.artikel.name} gespeichert.`);
  }

  const set = (teil: Partial<ArtikelForm>) => {
    setFormFehler(null);
    setForm((f) => (f ? { ...f, ...teil } : f));
  };

  const lieferantOptionen = lieferanten.map((l) => ({ value: l.id, label: l.name }));

  return (
    <Dialog
      open
      id="artikel-bearbeiten"
      title={form?.id ? form.name : "Artikel erfassen"}
      onClose={onClose}
      onCancel={(e) => speichert && e.preventDefault()}
      actions={
        <>
          <Button onClick={onClose} disabled={speichert}>Abbrechen</Button>
          <Button variant="primary" onClick={speichern} disabled={speichert || !form}>{speichert ? "Wird gespeichert …" : "Speichern"}</Button>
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
  );
}
