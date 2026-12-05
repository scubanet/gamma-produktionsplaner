"use client";

// Formular F 5.4 beim Verladen und bei der Ankunft: Kerntemperatur einer Kiste (Stichprobe) erfassen.
import { useEffect, useState } from "react";
import { Button, Dialog, Notice, TextField } from "@/lib/planer";
import { supabase } from "@/lib/supabase";
import { fehlerArt, fehlerText } from "@/lib/fehler";
import { VISUM_SPEICHER, geraetLesen, geraetMerken, gradText, temperaturAus } from "@/lib/temperatur";
import {
  fahrzeugSchluessel, grenzeKurz, transportAbweichung, transportartLabel, transportEingabe,
  type TransportFormular, type TransportGrenze, type TransportStufe,
} from "@/lib/transport";

const wert = (e: unknown) => (e as { target: HTMLInputElement }).target.value;

type Props = {
  kiste: { code: string; laufnummer: number; produkt?: string | null };
  service: string;
  stufe: TransportStufe;
  onClose: () => void;
  onErfasst: (antwort: { farbe: "gruen" | "gelb" | "rot"; meldung: string }) => void;
};

export default function TransportMessen({ kiste, service, stufe, onClose, onErfasst }: Props) {
  const [offen, setOffen] = useState(true);
  const [f, setF] = useState<TransportFormular>({
    temperatur: "", visum: geraetLesen(VISUM_SPEICHER), fahrzeug: geraetLesen(fahrzeugSchluessel(service)), ort: "", massnahme: "", bemerkung: "",
  });
  // undefined: wird geladen; null: Transportart der Kiste unbekannt.
  const [grenze, setGrenze] = useState<(TransportGrenze & { transportart: string }) | null | undefined>(undefined);
  const [fehler, setFehler] = useState<string | null>(null);
  const [speichert, setSpeichert] = useState(false);
  // Meldet die Datenbank eine Abweichung, die hier nicht erkannt wurde (Grenze nicht geladen): Massnahme trotzdem zeigen.
  const [massnahmeNoetig, setMassnahmeNoetig] = useState(false);
  const set = (teil: Partial<TransportFormular>) => setF((alt) => ({ ...alt, ...teil }));

  useEffect(() => {
    let gilt = true;
    (async () => {
      const g = await supabase.from("kiste_gewicht").select("transportart").eq("code", kiste.code).maybeSingle();
      const art = g.data?.transportart ?? null;
      if (!art) return gilt && setGrenze(null);
      const t = await supabase.from("transport_grenze").select("*").eq("transportart", art).maybeSingle();
      if (gilt) setGrenze(t.data ?? null);
    })().catch(() => gilt && setGrenze(null));
    return () => {
      gilt = false;
    };
  }, [kiste.code]);

  const t = temperaturAus(f.temperatur);
  const abw = t !== null && !!grenze && transportAbweichung(t, grenze);

  async function erfassen() {
    const a = transportEingabe(kiste.code, stufe, grenze ?? null, f);
    if ("fehler" in a) return setFehler(a.fehler);
    setSpeichert(true);
    setFehler(null);
    const r = await supabase.rpc("transporttemperatur_erfassen", a);
    setSpeichert(false);
    if (r.error) {
      if (r.error.message?.startsWith("Abweichung")) setMassnahmeNoetig(true);
      return setFehler(fehlerArt(r.error) === "verbindung" ? "Temperaturen lassen sich nur mit Netz erfassen. Wert notieren und später nachtragen." : fehlerText(r.error));
    }
    geraetMerken(VISUM_SPEICHER, a.p_visum);
    if (a.p_fahrzeug) geraetMerken(fahrzeugSchluessel(service), a.p_fahrzeug);
    onErfasst(r.data as unknown as { farbe: "gruen" | "gelb" | "rot"; meldung: string });
    setOffen(false);
  }

  const meta =
    grenze === undefined
      ? "Grenze wird geladen …"
      : grenze
        ? <>{transportartLabel(grenze.transportart)} · Grenze <span className={grenze.annahme ? "pl-assumed" : undefined}>{grenzeKurz(grenze)}</span></>
        : "Transportart unbekannt: ohne Grenze";

  return (
    <Dialog
      open={offen}
      id="transport-messen"
      title={`Temperatur Kiste ${kiste.laufnummer}${kiste.produkt ? ` · ${kiste.produkt}` : ""}`}
      meta={meta}
      onClose={onClose}
      onCancel={(e) => speichert && e.preventDefault()}
      actions={
        <>
          <Button onClick={() => setOffen(false)} disabled={speichert}>Abbrechen</Button>
          <Button variant="primary" onClick={erfassen} disabled={speichert || grenze === undefined}>{speichert ? "Wird erfasst …" : "Erfassen"}</Button>
        </>
      }
    >
      {fehler ? <Notice role="alert" title="Nicht erfasst">{fehler}</Notice> : null}
      <TextField
        id="transport-wert" label={stufe === "verladen" ? "Temperatur der Abfahrt in °C" : "Ankunftstemperatur in °C"} numeric required invalid={abw}
        value={f.temperatur} onChange={(e) => set({ temperatur: wert(e) })} placeholder="z.B. 3.5 oder −19" hint="Intern im Produkt gemessen (Kerntemperatur)."
      />
      {abw && grenze ? (
        <Notice role="alert" title={`Abweichung: ${gradText(t)} liegt ausserhalb von ${grenzeKurz(grenze)}`}>
          Ware prüfen und die Massnahme festhalten, z.B. «sofort in Kühlzelle, nach 30 Min. nachgemessen» oder «Küchenchef informiert, Ware gesperrt».
        </Notice>
      ) : null}
      {abw || massnahmeNoetig ? <TextField id="transport-massnahme" label="Massnahme" required multiline rows={3} value={f.massnahme} onChange={(e) => set({ massnahme: wert(e) })} /> : null}
      {stufe === "verladen" ? (
        <TextField id="transport-fahrzeug" label="Auto und Nummernschild" value={f.fahrzeug} onChange={(e) => set({ fahrzeug: wert(e) })} placeholder="z.B. Iveco Kühl, ZG 123 456" hint="Wird für diesen Service auf diesem Gerät vorgeschlagen." />
      ) : (
        <TextField id="transport-ort" label="Ort der Ankunft" value={f.ort} onChange={(e) => set({ ort: wert(e) })} hint="Leer: Ort des Anlasses. Die Zeit hält die App fest." />
      )}
      <TextField id="transport-visum" label="Visum" required autoComplete="off" value={f.visum} onChange={(e) => set({ visum: wert(e) })} placeholder="Kürzel, z.B. DW" />
      <TextField id="transport-bemerkung" label="Bemerkung (freiwillig)" value={f.bemerkung} onChange={(e) => set({ bemerkung: wert(e) })} />
    </Dialog>
  );
}
