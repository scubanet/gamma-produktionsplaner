"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Dialog, Notice, Select, TextField } from "@/lib/planer";
import { supabase } from "@/lib/supabase";
import { ERFASSEN_LEER, PRODUKTION, STATUS, erfassenAufruf, fehlerText, type Erfassen } from "@/lib/anlass";

export type Vorlage = { id: string; name: string };

const wert = (e: unknown) => (e as { target: HTMLInputElement }).target.value;

/**
 * Dialog «Anlass erfassen»: leer beginnen oder einen bestehenden Anlass kopieren. Nach dem Speichern öffnet sich der neue
 * Anlass; dort kommen Gerichte, weitere Services und die übrigen Angaben dazu.
 * start: Werte beim Öffnen (z.B. Vorlage und Name beim Knopf «Anlass kopieren»).
 * Nur einhängen, solange der Dialog offen ist: so beginnt jedes Öffnen mit frischen Eingaben.
 */
export function AnlassErfassen({ onClose, vorlagen, start }: {
  onClose: () => void;
  vorlagen: Vorlage[];
  start?: Partial<Erfassen>;
}) {
  const router = useRouter();
  const [e, setE] = useState<Erfassen>({ ...ERFASSEN_LEER, ...start });
  const [saisons, setSaisons] = useState<{ id: string; name: string }[]>([]);
  const [fehler, setFehler] = useState<string | null>(null);
  const [speichert, setSpeichert] = useState(false);
  const set = (teil: Partial<Erfassen>) => {
    setE((x) => ({ ...x, ...teil }));
    setFehler(null);
  };

  // Saisons nur für «in Wellen» nötig, aber klein genug, um sie gleich zu laden.
  useEffect(() => {
    supabase.from("saison").select("id, name").order("name").then((r) => setSaisons(r.data ?? []));
  }, []);

  async function speichern() {
    const a = erfassenAufruf(e);
    if ("fehler" in a) return setFehler(a.fehler);
    setSpeichert(true);
    const r = a.fn === "anlass_anlegen" ? await supabase.rpc("anlass_anlegen", a.args) : await supabase.rpc("anlass_kopieren", a.args);
    setSpeichert(false);
    if (r.error) return setFehler(fehlerText(r.error));
    onClose();
    router.push(`/anlaesse/bearbeiten/?id=${r.data}`);
  }

  const kopie = !!e.vorlage;
  const vorlageName = vorlagen.find((v) => v.id === e.vorlage)?.name;

  return (
    <Dialog
      open
      id="anlass-erfassen"
      title={kopie ? "Anlass kopieren" : "Anlass erfassen"}
      meta={kopie ? `Vorlage: ${vorlageName ?? "[Anlass]"}` : "Legt den Anlass mit Menülinie «Menü» und einem Service an"}
      onClose={onClose}
      onCancel={(ev) => speichert && ev.preventDefault()}
      actions={
        <>
          <Button onClick={onClose} disabled={speichert}>Abbrechen</Button>
          <Button variant="primary" onClick={speichern} disabled={speichert}>
            {speichert ? "Wird angelegt …" : kopie ? "Kopie anlegen" : "Anlass anlegen"}
          </Button>
        </>
      }
    >
      <div className="pl-grid-2">
        <Select
          id="erfassen-vorlage"
          label="Beginnen mit"
          value={e.vorlage}
          onChange={(v) => set({ vorlage: v })}
          options={[{ value: "", label: "leerem Anlass" }, ...vorlagen.map((v) => ({ value: v.id, label: `Kopie von ${v.name}` }))]}
          hint={kopie ? "übernimmt Menü, Mengen pro Gast, Services und Geschirr" : "Gerichte danach im Anlass hinzufügen"}
        />
        <TextField id="erfassen-name" label="Anlass" value={e.name} onChange={(ev) => set({ name: wert(ev) })} placeholder="Weihnachtsessen Muster AG" required />
        <TextField id="erfassen-datum" type="date" label="Datum" value={e.datum} onChange={(ev) => set({ datum: wert(ev) })} hint={kopie ? "Services wandern um denselben Abstand" : "Datum des Services"} required />
        <TextField
          id="erfassen-gaeste"
          label="Gäste"
          numeric
          value={e.gaeste}
          onChange={(ev) => set({ gaeste: wert(ev) })}
          hint={kopie ? "leer = wie Vorlage; bei mehreren Services behält jeder seine Gäste" : "Gäste des Services, zählen für die Mengen"}
          required={!kopie}
        />
        {kopie ? null : (
          <>
            <TextField id="erfassen-kunde" label="Kunde" value={e.kunde} onChange={(ev) => set({ kunde: wert(ev) })} placeholder="[Kunde]" />
            <TextField id="erfassen-ort" label="Ort" value={e.ort} onChange={(ev) => set({ ort: wert(ev) })} placeholder="[Ort]" />
            <Select
              id="erfassen-produktion"
              label="Produktion"
              value={e.produktion}
              onChange={(v) => set(v === "anlass" ? { produktion: v, saison_id: "" } : { produktion: v })}
              options={PRODUKTION.map((p) => ({ value: p.wert, label: p.label }))}
              hint={e.produktion === "anlass" ? "Küchenpass «Kleinanlässe», ohne Saison" : "in den Wellen der Saison"}
            />
            {e.produktion === "wellen" ? (
              <Select
                id="erfassen-saison"
                label="Saison"
                value={e.saison_id}
                onChange={(v) => set({ saison_id: v })}
                options={[{ value: "", label: "[Saison wählen]" }, ...saisons.map((s) => ({ value: s.id, label: s.name }))]}
              />
            ) : null}
          </>
        )}
        <Select
          id="erfassen-status"
          label="Status"
          value={e.status}
          onChange={(v) => set({ status: v })}
          options={STATUS.filter((s) => s.wert === "option" || s.wert === "bestaetigt").map((s) => ({ value: s.wert, label: s.label }))}
        />
      </div>
      {kopie ? <p className="pl-small">Kunde, Ort, Produktion und Saison kommen aus der Vorlage und lassen sich danach im Anlass ändern. Nicht kopiert werden Nummer, Karten, Personal, Geräte, Kosten und alles aus Produktion und Scannen.</p> : null}
      {fehler ? <Notice role="alert" title="Nicht angelegt">{fehler}</Notice> : null}
    </Dialog>
  );
}
