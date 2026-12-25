"use client";

import { useRef, useState } from "react";
import { Button, Checkbox, Notice, Select, TextField } from "@/lib/planer";
import { katalogKandidaten, lesen, zeilenAus, type BpEntwurf, type ImportZeile } from "@/lib/bp-import";
import { diaetVon } from "@/lib/komponenten-abgleich";
import { pdfStuecke } from "@/lib/pdf-lesen";

export type KatalogEintrag = { id: string; name: string; gang: string | null };

/**
 * PDF aus Bp Event wählen (MEP-Sheet oder Auftragsbestätigung) und im Browser lesen. Das Ergebnis geht an onGelesen;
 * die Datei wird nirgends hochgeladen.
 */
export function PdfWahl({ onGelesen, datei }: { onGelesen: (e: BpEntwurf, datei: string) => void | Promise<void>; datei: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [liest, setLiest] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);

  async function gewaehlt(f: File | undefined) {
    if (!f) return;
    setFehler(null);
    setLiest(true);
    try {
      const r = lesen(zeilenAus(await pdfStuecke(f)));
      if ("fehler" in r) setFehler(r.fehler);
      else await onGelesen(r, f.name);
    } catch {
      setFehler("Das PDF liess sich nicht lesen. Ist es ein PDF aus Bp Event (kein Scan)?");
    } finally {
      setLiest(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div>
      <input ref={input} type="file" accept="application/pdf,.pdf" hidden onChange={(ev) => gewaehlt(ev.target.files?.[0])} />
      <Button icon="plus" variant={datei ? "secondary" : "primary"} disabled={liest} onClick={() => input.current?.click()}>
        {liest ? "PDF wird gelesen …" : datei ? "Anderes PDF wählen" : "PDF wählen"}
      </Button>
      <p className="pl-small">
        {datei ? `Gelesen: ${datei}. Angaben und Gerichte prüfen, dann anlegen.` : "MEP-Sheet oder Auftragsbestätigung aus Bp Event. Das PDF wird nur hier im Browser gelesen."}
      </p>
      {fehler ? <Notice role="alert" title="PDF nicht erkannt">{fehler}</Notice> : null}
    </div>
  );
}

/** Prüfliste: je Gericht aus dem PDF übernehmen ja/nein, Bezeichnung, Katalog-Gericht oder eigenes, Gang und Anteil; beim eigenen Gericht dazu die bestehenden Komponenten. */
export function ImportListe({ zeilen, onChange, katalog, gaenge }: {
  zeilen: ImportZeile[];
  onChange: (z: ImportZeile[]) => void;
  katalog: KatalogEintrag[];
  gaenge: string[];
}) {
  const setz = (key: string, teil: Partial<ImportZeile>) => onChange(zeilen.map((z) => (z.key === key ? { ...z, ...teil } : z)));
  const anzahl = zeilen.filter((z) => z.uebernehmen).length;
  const ausKatalog = zeilen.filter((z) => z.uebernehmen && z.gerichtId).length;

  const teile = zeilen.filter((z) => z.uebernehmen && !z.gerichtId).flatMap((z) => z.bestandteile);
  const erkannt = teile.filter((b) => b.komponenteId).length;

  return (
    <div className="pl-stack">
      <p className="pl-small">
        {anzahl} von {zeilen.length} Gerichten übernehmen, davon {ausKatalog} aus dem Katalog (mit Komponenten und Mengen).
        {teile.length ? ` In den eigenen Gerichten sind ${erkannt} von ${teile.length} Bestandteilen als bestehende Komponente erkannt; sie werden verknüpft, nicht neu erfasst. Die Mengen pro Gast danach im Anlass eintragen.` : null}
      </p>
      {zeilen.map((z, i) => {
        const kopf = i === 0 || zeilen[i - 1].rubrik !== z.rubrik ? z.rubrik : null;
        const name = z.bezeichnung.split(":")[0];
        const kandidaten = katalogKandidaten(name, katalog);
        const gewaehlt = katalog.find((k) => k.id === z.gerichtId);
        const optionen = [
          { value: "", label: "eigenes Gericht" },
          ...(gewaehlt && !kandidaten.some((k) => k.id === gewaehlt.id) ? [{ value: gewaehlt.id, label: `Katalog: ${gewaehlt.name}` }] : []),
          ...kandidaten.map((k) => ({ value: k.id, label: `Katalog: ${k.name} (${Math.round(k.score * 100)} %)` })),
        ];
        return (
          <div key={z.key} className="pl-stack">
            {kopf !== null ? <div className="pl-eyebrow">{kopf || "Ohne Rubrik"}</div> : null}
            <Checkbox label={z.bezeichnung} checked={z.uebernehmen} onChange={(ev) => setz(z.key, { uebernehmen: (ev as { target: HTMLInputElement }).target.checked })} />
            {z.uebernehmen ? (
              <>
                <div className="pl-grid-3">
                  <Select
                    id={`imp-gericht-${z.key}`}
                    label="Gericht"
                    value={z.gerichtId}
                    options={optionen}
                    onChange={(v) => {
                      const k = katalog.find((x) => x.id === v);
                      setz(z.key, { gerichtId: v, ...(k?.gang && gaenge.includes(k.gang) ? { gang: k.gang } : {}) });
                    }}
                    hint={kandidaten.length ? undefined : "kein ähnliches im Katalog"}
                  />
                  <Select id={`imp-gang-${z.key}`} label="Gang" value={z.gang} options={gaenge.map((g) => ({ value: g, label: g }))} onChange={(v) => setz(z.key, { gang: v })} />
                  <TextField
                    id={`imp-anteil-${z.key}`}
                    label="Anteil %"
                    numeric
                    value={z.anteil}
                    onChange={(ev) => setz(z.key, { anteil: (ev as { target: HTMLInputElement }).target.value })}
                    hint={z.key === "personal" ? "Personen / Gäste" : "Anteil der Gäste"}
                  />
                </div>
                <TextField id={`imp-bez-${z.key}`} label="Bezeichnung im Menü" value={z.bezeichnung} onChange={(ev) => setz(z.key, { bezeichnung: (ev as { target: HTMLInputElement }).target.value })} />
                {!z.gerichtId && z.bestandteile.length ? (
                  <>
                    <div className="pl-grid-3">
                      {z.bestandteile.map((b, n) => (
                        <Select
                          key={b.text}
                          id={`imp-teil-${z.key}-${n}`}
                          label={b.text}
                          value={b.komponenteId}
                          options={[{ value: "", label: "nicht verknüpfen" }, ...b.kandidaten.map((k) => ({ value: k.id, label: `${k.name} (${k.kategorie})` }))]}
                          onChange={(v) => setz(z.key, { bestandteile: z.bestandteile.map((x, j) => (j === n ? { ...x, komponenteId: v, score: null } : x)) })}
                          hint={b.komponenteId ? "bestehende Komponente" : b.kandidaten.length ? "ähnliche vorhanden, bitte prüfen" : "nicht im Planer gefunden"}
                        />
                      ))}
                    </div>
                    {diaetVon(z.bezeichnung) ? <p className="pl-small">Das Gericht ist als {diaetVon(z.bezeichnung)} bezeichnet: Bitte prüfen, ob das für die gewählten Komponenten stimmt.</p> : null}
                  </>
                ) : null}
              </>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
