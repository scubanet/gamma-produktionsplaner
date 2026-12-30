"use client";

import { useEffect, useRef, useState } from "react";
import { Button, Notice, TextField } from "@/lib/planer";
import { kameraFehler, kameraStarten, type Kamera } from "@/lib/scan-kamera";
import { istWiederholung } from "@/lib/scan-offline";

/** Etikett der leeren Kiste scannen oder die grosse Nummer tippen. Die Kamera läuft nur, solange keine Kiste offen ist. */
export default function Kistenscan({ an, onAn, gesperrt, onCode }: { an: boolean; onAn: (an: boolean) => void; gesperrt: boolean; onCode: (code: string) => void }) {
  const [hinweis, setHinweis] = useState<string | null>(null);
  const [nummer, setNummer] = useState("");
  const video = useRef<HTMLVideoElement>(null);
  const melden = useRef(onCode);
  const letzter = useRef<{ text: string; zeit: number } | null>(null);
  useEffect(() => {
    melden.current = onCode;
  }, [onCode]);

  useEffect(() => {
    if (!an || !video.current) return;
    let gilt = true;
    let k: Kamera | null = null;
    kameraStarten(video.current, (text) => {
      const jetzt = Date.now();
      if (istWiederholung(letzter.current, text, jetzt)) return;
      letzter.current = { text, zeit: jetzt };
      melden.current(text);
    }).then(
      (neu) => (gilt ? ((k = neu), setHinweis(null)) : neu.stoppen()),
      (e) => gilt && setHinweis(kameraFehler(e)),
    );
    return () => {
      gilt = false;
      k?.stoppen();
    };
  }, [an]);

  return (
    <>
      {an ? <video ref={video} className="pl-packziel__bild" aria-label="Kamerabild" /> : null}
      {hinweis ? <Notice role="alert" title="Kamera">{hinweis}</Notice> : null}
      {an ? <Button onClick={() => onAn(false)}>Kamera aus</Button> : <Button variant="primary" onClick={() => onAn(true)}>Kiste scannen</Button>}
      <form
        className="pl-list-row"
        onSubmit={(e) => {
          e.preventDefault();
          if (!nummer.trim()) return;
          onCode(nummer.trim());
          setNummer("");
        }}
      >
        <TextField id="packen-nummer" label="oder Nummer auf dem Etikett" numeric autoComplete="off" value={nummer} onChange={(e) => setNummer((e as { target: HTMLInputElement }).target.value)} />
        <Button type="submit" disabled={gesperrt || !nummer.trim()}>Öffnen</Button>
      </form>
    </>
  );
}
