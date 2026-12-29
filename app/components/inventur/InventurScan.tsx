"use client";

import { useEffect, useRef, useState } from "react";
import { Button, ScanFlaeche, TextField } from "@/lib/planer";
import { supabase } from "@/lib/supabase";
import { fehlerArt, fehlerText } from "@/lib/fehler";
import { scanCodeLesen } from "@/lib/scan-code";
import { kameraFehler, kameraStarten, signal, type Kamera } from "@/lib/scan-kamera";
import { istWiederholung } from "@/lib/scan-offline";

type Farbe = "gruen" | "gelb" | "rot";
type Antwort = { farbe: Farbe; meldung: string; ergebnis?: string };
const TON = { gruen: "ok", gelb: "warn", rot: "fehler" } as const;

/** Beutel scannen: was gescannt ist, wird beim Buchen sicher nicht ausgebucht; Ausgebuchtes kommt zurück. */
export default function InventurScan({ inventur, onOhneNetz, onFertig }: { inventur: string; onOhneNetz: (seriennummer: string) => void; onFertig: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const letzter = useRef<{ text: string; zeit: number } | null>(null);
  const beschaeftigt = useRef(false);
  const [antwort, setAntwort] = useState<Antwort | null>(null);
  const [anzahl, setAnzahl] = useState(0);
  const [hinweis, setHinweis] = useState<string | null>(null);
  const [kamera, setKamera] = useState<Kamera | null>(null);
  const [licht, setLicht] = useState(false);
  const [vonHand, setVonHand] = useState(false);
  const [eingabe, setEingabe] = useState("");

  const zeigen = (a: Antwort) => {
    setAntwort(a);
    signal(a.farbe);
  };
  async function verarbeiten(text: string) {
    if (beschaeftigt.current) return;
    const c = scanCodeLesen(text);
    if (c.art !== "beutel") return zeigen({ farbe: "rot", meldung: c.art === "kiste" ? "Das ist eine Kiste. Hier werden Beutel gescannt." : "Unbekannter Code." });
    beschaeftigt.current = true;
    try {
      const r = await supabase.rpc("inventur_beutel_scannen", { p_inventur: inventur, p_seriennummer: c.seriennummer });
      if (r.error && fehlerArt(r.error) === "verbindung") {
        onOhneNetz(c.seriennummer);
        setAnzahl((n) => n + 1);
        return zeigen({ farbe: "gelb", meldung: "Kein Netz: Beutel gemerkt, wird nachgesendet." });
      }
      if (r.error) return zeigen({ farbe: "rot", meldung: fehlerText(r.error) });
      const a = r.data as unknown as Antwort;
      if (a.ergebnis === "sicher" || a.ergebnis === "gefunden") setAnzahl((n) => n + 1);
      zeigen(a);
    } finally {
      beschaeftigt.current = false;
    }
  }
  const verarbeitenRef = useRef(verarbeiten);
  useEffect(() => {
    verarbeitenRef.current = verarbeiten;
  });

  useEffect(() => {
    if (!videoRef.current) return;
    let gilt = true;
    let k: Kamera | null = null;
    let wach: { release: () => Promise<void> } | null = null;
    kameraStarten(videoRef.current, (text) => {
      const jetzt = Date.now();
      if (istWiederholung(letzter.current, text, jetzt)) return;
      letzter.current = { text, zeit: jetzt };
      void verarbeitenRef.current(text);
    }).then(
      (neu) => {
        if (!gilt) return neu.stoppen();
        k = neu;
        setKamera(neu);
      },
      (e) => gilt && setHinweis(kameraFehler(e)),
    );
    (navigator as unknown as { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request("screen").then(
      (w) => (gilt ? (wach = w) : void w.release()),
      () => {},
    );
    return () => {
      gilt = false;
      k?.stoppen();
      void wach?.release();
    };
  }, []);

  return (
    <ScanFlaeche
      tone={antwort ? TON[antwort.farbe] : "neutral"}
      label="Inventur scannen"
      kopf={<><span>Inventur</span><span>{`${anzahl} gescannt`}</span></>}
      titel={antwort?.meldung ?? "Beutel scannen"}
      text={<>Gescannte Beutel bleiben beim Buchen sicher im Lager. Die Anzahl danach auf der Liste eintragen. {hinweis}</>}
      actions={
        <>
          <Button variant="primary" onClick={onFertig}>Zur Liste</Button>
          {kamera?.licht ? <Button onClick={() => kamera.licht?.(!licht).then(() => setLicht(!licht), () => {})}>{licht ? "Licht aus" : "Taschenlampe"}</Button> : null}
          <Button onClick={() => setVonHand((v) => !v)}>Code eingeben</Button>
        </>
      }
    >
      <video ref={videoRef} aria-label="Kamerabild" />
      {vonHand ? (
        <form className="pl-scan__eingabe pl-stack" onSubmit={(e) => {
          e.preventDefault();
          if (!eingabe.trim()) return;
          void verarbeiten(eingabe);
          setEingabe("");
        }}>
          <TextField id="inventur-code" label="Code von Hand" code value={eingabe} onChange={(e) => setEingabe((e as { target: HTMLInputElement }).target.value)} autoComplete="off" hint="Seriennummer unter dem QR-Code" />
          <div className="pl-actions">
            <Button variant="primary" type="submit" disabled={!eingabe.trim()}>Prüfen</Button>
            <Button onClick={() => setVonHand(false)}>Zur Kamera</Button>
          </div>
        </form>
      ) : null}
    </ScanFlaeche>
  );
}
