"use client";

import { useState } from "react";
import { Button, Card, Checkbox, Select, TextField } from "@/lib/planer";
import { supabase } from "@/lib/supabase";
import { istGeaendert } from "@/lib/ungespeichert";
import { Ungespeichert } from "@/components/Ungespeichert";
import { formatDatum, formatZahl } from "@/lib/format";
import { ANLASS_SPALTEN, PRODUKTION, STATUS, fehlerText, kopfAus, kopfUpdate, produktionLabel, statusLabel, type Anlass, type Kopf } from "@/lib/anlass";
import { useStufe } from "@/components/Anmeldung";
import { darf } from "@/lib/stufe";

export type Stamm = {
  saisons: { id: string; name: string }[];
  betriebe: { code: string; name: string; faktor_vk: number | null }[];
  angebotsformen: { code: string; name: string }[];
};

const wert = (e: unknown) => (e as { target: HTMLInputElement }).target.value;
const haken = (e: unknown) => (e as { target: HTMLInputElement }).target.checked;

export function AnlassKopf({ anlass, stamm, onGespeichert, onFehler }: {
  anlass: Anlass;
  stamm: Stamm;
  onGespeichert: (a: Anlass) => void;
  onFehler: (text: string) => void;
}) {
  const stufe = useStufe();
  const planen = darf(stufe, "planen");
  const preise = darf(stufe, "preise");
  const [k, setK] = useState<Kopf>(() => kopfAus(anlass));
  const [speichert, setSpeichert] = useState(false);
  const set = (teil: Partial<Kopf>) => setK((x) => ({ ...x, ...teil }));
  const geaendert = istGeaendert(k, kopfAus(anlass));

  async function speichern() {
    const r = kopfUpdate(k);
    if ("fehler" in r) return onFehler(r.fehler);
    setSpeichert(true);
    const u = await supabase.from("anlass").update(r.update).eq("id", anlass.id).select(ANLASS_SPALTEN).single();
    setSpeichert(false);
    if (u.error) return onFehler(fehlerText(u.error));
    setK(kopfAus(u.data));
    onGespeichert(u.data);
  }

  // Ohne «planen» reine Leseansicht: Werte als Text, kein Formular.
  if (!planen) {
    const felder: [string, string | null | undefined][] = [
      ["Anlass", anlass.name],
      ["Nummer", anlass.nummer],
      ["Kunde", anlass.kunde],
      ["Datum von", anlass.datum ? formatDatum(anlass.datum) : null],
      ["Datum bis", anlass.datum_bis ? formatDatum(anlass.datum_bis) : null],
      ["Ort", anlass.ort],
      ["Produktion", produktionLabel(anlass.produktion)],
      ["Saison", anlass.produktion === "anlass" ? "keine (Kleinanlass)" : stamm.saisons.find((s) => s.id === anlass.saison_id)?.name],
      ["Vorlauf (Tage)", String(anlass.vorlauf_tage)],
      ["Status", statusLabel(anlass.status)],
      ["Betrieb", stamm.betriebe.find((b) => b.code === anlass.betrieb)?.name],
      ["Angebotsform", stamm.angebotsformen.find((a) => a.code === anlass.angebotsform)?.name],
      ["Gäste (Richtwert)", anlass.gaeste === null ? null : formatZahl(anlass.gaeste)],
      ["Interne Bemerkung", anlass.bemerkung],
      ["Sicherheitskontrolle", anlass.sicherheitskontrolle ? "ja: jede Kiste wird einzeln kontrolliert" : "nein"],
    ];
    return (
      <Card title="Anlass" meta={anlass.produktion === "anlass" ? "Kleinanlass: produziert für sich im Küchenpass «Kleinanlässe»" : "Saison und Datum bestimmen die Produktionswellen"}>
        <div className="pl-grid-3">
          {felder.map(([label, text]) => (
            <div key={label}>
              <div className="pl-label">{label}</div>
              <div>{text || "–"}</div>
            </div>
          ))}
        </div>
      </Card>
    );
  }

  return (
    <Card title="Anlass" meta={anlass.produktion === "anlass" ? "Kleinanlass: produziert für sich im Küchenpass «Kleinanlässe»" : "Saison und Datum bestimmen die Produktionswellen"}>
      <Ungespeichert geaendert={geaendert && !speichert} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          speichern();
        }}
      >
        <div className="pl-grid-3">
          <TextField id="name" label="Anlass" value={k.name} onChange={(e) => set({ name: wert(e) })} required />
          <TextField id="nummer" label="Nummer" value={k.nummer} onChange={(e) => set({ nummer: wert(e) })} placeholder="[Nummer]" />
          <TextField id="kunde" label="Kunde" value={k.kunde} onChange={(e) => set({ kunde: wert(e) })} placeholder="[Kunde]" />
          <TextField id="datum" type="date" label="Datum von" value={k.datum} onChange={(e) => set({ datum: wert(e) })} />
          <TextField id="datum-bis" type="date" label="Datum bis" value={k.datum_bis} onChange={(e) => set({ datum_bis: wert(e) })} hint="leer bei eintägigem Anlass" />
          <TextField id="ort" label="Ort" value={k.ort} onChange={(e) => set({ ort: wert(e) })} placeholder="[Ort]" />
          <Select
            id="produktion"
            label="Produktion"
            value={k.produktion}
            onChange={(v) => set(v === "anlass" ? { produktion: v, saison_id: "" } : { produktion: v })}
            options={PRODUKTION.map((p) => ({ value: p.wert, label: p.label }))}
            hint={k.produktion === "anlass" ? "Küchenpass «Kleinanlässe»; zählt nicht für die Wellen der Saison" : "in den Wellen der Saison"}
          />
          {k.produktion === "anlass" ? (
            <div>
              <div className="pl-label">Saison</div>
              <div>keine (Kleinanlass)</div>
              <div className="pl-field__hint">Ein Kleinanlass hat bewusst keine Saison und zählt nicht für die Wellen. Für die Wellen oben «in Wellen (Saison)» wählen.</div>
            </div>
          ) : (
            <Select
              id="saison"
              label="Saison"
              value={k.saison_id}
              onChange={(v) => set({ saison_id: v })}
              options={[{ value: "", label: "[Saison wählen]" }, ...stamm.saisons.map((s) => ({ value: s.id, label: s.name }))]}
              hint="ohne Saison zählt der Anlass nicht für Produktionswellen"
            />
          )}
          <TextField id="vorlauf" label="Vorlauf (Tage)" numeric value={k.vorlauf_tage} onChange={(e) => set({ vorlauf_tage: wert(e) })} hint={k.produktion === "anlass" ? "Produktion so viele Tage vor dem ersten Service; Samstag/Sonntag gilt Freitag. 0 = am Anlasstag selbst (z.B. Montag früh für Montagabend)" : "Anlieferung vor dem ersten Tag"} />
          <Select id="status" label="Status" value={k.status} onChange={(v) => set({ status: v })} options={STATUS.map((s) => ({ value: s.wert, label: s.label }))} hint="Geht am Morgen nach dem letzten Service von selbst auf «Durchgeführt». Zurück auf «Bestätigt» gesetzt, bleibt der Anlass offen." />
          <Select
            id="betrieb"
            label="Betrieb"
            value={k.betrieb}
            onChange={(v) => set({ betrieb: v })}
            options={[{ value: "", label: "[Betrieb wählen]" }, ...stamm.betriebe.map((b) => ({ value: b.code, label: preise ? `${b.name} (Faktor ${b.faktor_vk === null ? "[Faktor]" : formatZahl(b.faktor_vk, 1)})` : b.name }))]}
          />
          <Select
            id="angebotsform"
            label="Angebotsform"
            value={k.angebotsform}
            onChange={(v) => set({ angebotsform: v })}
            options={[{ value: "", label: "[Angebotsform wählen]" }, ...stamm.angebotsformen.map((a) => ({ value: a.code, label: a.name }))]}
          />
          <TextField id="gaeste" label="Gäste (Richtwert)" numeric value={k.gaeste} onChange={(e) => set({ gaeste: wert(e) })} hint="für Mengen zählen die Gäste der Services" />
          <TextField id="bemerkung" label="Interne Bemerkung" value={k.bemerkung} onChange={(e) => set({ bemerkung: wert(e) })} />
          <div>
            <Checkbox label="Sicherheitskontrolle (jede Kiste wird einzeln geröntgt, z.B. WEF)" checked={k.sicherheitskontrolle} onChange={(e) => set({ sicherheitskontrolle: haken(e) })} />
            <div className="pl-field__hint">Scan-App: Stufe «Kontrolle» pro Kiste; Transport im Rollwagen statt auf einer eingerollten Palette.</div>
          </div>
        </div>
        <div className="pl-actions">
          {geaendert ? <span className="pl-small" role="status">Ungespeicherte Änderungen</span> : null}
          <Button type="submit" variant="primary" disabled={speichert}>
            {speichert ? "Wird gespeichert …" : "Anlass speichern"}
          </Button>
        </div>
      </form>
    </Card>
  );
}
