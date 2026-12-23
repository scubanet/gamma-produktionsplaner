"use client";

import { useEffect, useRef, useState } from "react";
import { Button, Dialog, Notice, SegmentedControl, TextField } from "@/lib/planer";
import { supabase } from "@/lib/supabase";
import { fehlerText } from "@/lib/fehler";
import { formatDatum } from "@/lib/format";
import { heuteZuerich } from "@/lib/kleinanlass";
import { naechsteArbeitstage, tagKurz, type TagesZeile } from "@/lib/tagesliste";
import { vorschlagArgs, verschiebenMengeText, type EinplanenVorschlag } from "@/lib/einplanen";
import { verschiebenAnsLager, verschiebenHerkunft, verschiebenHinweise, verschiebenPlan } from "@/lib/verschieben";

type Props = {
  /** Eine Zeile oder alle offenen Zeilen einer Gruppe (gleiches Produkt für mehrere Anlässe). */
  zeilen: TagesZeile[];
  titel: string;
  onClose: () => void;
  /** Nach dem Verschieben: Meldung für die Seite, die neu lädt. */
  onVerschoben: (text: string) => void;
};

const wert = (e: unknown) => (e as { target: HTMLInputElement }).target.value;

/** Menge ans Lager für eine Zeile; null = nicht rechenbar oder die Zeile ist schon ein Termin bzw. eine Lagerproduktion. */
async function vorschlagLaden(z: TagesZeile): Promise<EinplanenVorschlag | null> {
  const h = verschiebenHerkunft(z);
  if (!h) return null;
  const r = await supabase.rpc("einplanen_vorschlag", vorschlagArgs(h, z.komponente_id!));
  if (r.error) throw r.error;
  return (r.data?.[0] as EinplanenVorschlag | undefined) ?? null;
}

/** Eine Zeile speichern: ans Lager planen (sonst Termin ohne Menge), oder neuer Tag für Termin bzw. Lagerproduktion. */
async function speichern(z: TagesZeile, tag: string, heute: string): Promise<string | null> {
  const p = verschiebenPlan(z, tag, heute);
  if ("fehler" in p) return p.fehler;
  let lager: ReturnType<typeof verschiebenAnsLager> = null;
  if (p.art === "neuer_termin") {
    // Pro Zeile neu rechnen: die Zeile davor kann die Menge schon mitgenommen haben.
    try {
      lager = verschiebenAnsLager(p.zeile, z.zustaendig || null, await vorschlagLaden(z));
    } catch (e) {
      return fehlerText(e as Error);
    }
    if (lager === "gedeckt") return null;
  }
  const r = lager
    ? await supabase.from("lagerproduktion").insert(lager).select("id")
    : p.art === "neuer_termin"
      ? await supabase.from("produktion_termin").insert(p.zeile).select("id")
      : await supabase.from(p.art === "termin" ? "produktion_termin" : "lagerproduktion").update({ tag: p.tag }).eq("id", p.id).select("id");
  if (r.error) return fehlerText(r.error);
  return r.data?.length ? null : "Nicht gespeichert: keine Berechtigung.";
}

/**
 * Produktion von «Heute» auf einen späteren Tag schieben (Wunsch Dominik 16.12.2026). Die Zeile verschwindet am
 * bisherigen Tag und steht am neuen Tag als «eingeplant»; seit dem
 * 23.12.2026 als Lagerproduktion mit der Menge, die noch fehlt.
 */
export function VerschiebenDialog({ zeilen, titel, onClose, onVerschoben }: Props) {
  const heute = heuteZuerich();
  const vorschlaege = naechsteArbeitstage(heute, 5);
  const [offen, setOffen] = useState(true);
  const [tag, setTag] = useState(vorschlaege[0]);
  const [fehler, setFehler] = useState<string | null>(null);
  const [speichert, setSpeichert] = useState(false);
  const [ersterService, setErsterService] = useState<string | null>(null);
  /** Was ans Lager geht, pro Produkt die grösste Menge (sie enthält die früheren Bedarfe); leer, solange gerechnet wird. */
  const [mengen, setMengen] = useState<EinplanenVorschlag[]>([]);
  const laeuft = useRef(false);

  useEffect(() => {
    let aktiv = true;
    void Promise.all(zeilen.map(async (z) => ({ z, v: await vorschlagLaden(z) })))
      .then((liste) => {
        const pro = new Map<string, EinplanenVorschlag>();
        for (const { z, v } of liste) {
          if (v && !v.eigener_termin && !(Number(pro.get(z.komponente_id)?.menge ?? -1) >= v.menge)) pro.set(z.komponente_id, v);
        }
        if (aktiv) setMengen([...pro.values()]);
      })
      // Nur Anzeige; beim Speichern wird neu gerechnet und ein Fehler gemeldet.
      .catch(() => undefined);
    return () => {
      aktiv = false;
    };
    // Der Dialog wird pro Aufruf neu aufgebaut (key).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Erster Service der Anlässe (für den Hinweis «Anlass ist schon am …»); bei Wellen ohne Hinweis.
  useEffect(() => {
    const ids = [...new Set(zeilen.map((z) => z.anlass_id).filter((x): x is string => !!x))];
    if (!ids.length) return;
    void supabase
      .from("service")
      .select("datum")
      .in("anlass_id", ids)
      .order("datum")
      .limit(1)
      .then((r) => setErsterService(r.data?.[0]?.datum ?? null));
    // Der Dialog wird pro Aufruf neu aufgebaut (key).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function verschieben() {
    if (laeuft.current) return;
    for (const z of zeilen) {
      const p = verschiebenPlan(z, tag, heute);
      if ("fehler" in p) return setFehler(zeilen.length > 1 ? `${z.detail ?? z.titel}: ${p.fehler}` : p.fehler);
    }
    laeuft.current = true;
    setSpeichert(true);
    setFehler(null);
    const fehlerListe: string[] = [];
    let ok = 0;
    for (const z of zeilen) {
      const f = await speichern(z, tag, heute);
      if (f) fehlerListe.push(zeilen.length > 1 ? `${z.detail ?? z.titel}: ${f}` : f);
      else ok++;
    }
    setSpeichert(false);
    laeuft.current = false;
    if (fehlerListe.length) {
      setFehler(fehlerListe.join("; "));
      if (ok) onVerschoben(`${titel}: ${ok} von ${zeilen.length} auf ${formatDatum(tag)} verschoben.`);
      return;
    }
    onVerschoben(`${titel} auf ${formatDatum(tag)} verschoben.`);
    setOffen(false);
  }

  const optionen = vorschlaege.map((t) => ({ value: t, label: tagKurz(t) }));
  if (!optionen.some((o) => o.value === tag)) optionen.push({ value: tag, label: tagKurz(tag) });
  const hinweise = verschiebenHinweise(tag, ersterService);

  return (
    <Dialog
      open={offen}
      id="verschieben"
      title={`Verschieben: ${titel}`}
      meta={zeilen.length > 1 ? `${zeilen.length} Anlässe` : (zeilen[0]?.faellig_am ? `geplant ${formatDatum(zeilen[0].faellig_am)}` : undefined)}
      onClose={onClose}
      onCancel={(e) => speichert && e.preventDefault()}
      actions={
        <>
          <Button onClick={() => setOffen(false)} disabled={speichert}>Abbrechen</Button>
          <Button variant="primary" onClick={verschieben} disabled={speichert}>
            {speichert ? "Wird verschoben …" : `Auf ${tagKurz(tag)} verschieben`}
          </Button>
        </>
      }
    >
      {fehler ? <Notice role="alert" title="Nicht verschoben">{fehler}</Notice> : null}
      <SegmentedControl label="Neuer Tag" value={tag} onChange={setTag} options={optionen} />
      <TextField id="verschieben-tag" type="date" label="Anderer Tag" value={tag} onChange={(e) => setTag(wert(e))} required />
      {hinweise.length ? (
        <Notice role="status" title="Hinweis">
          {hinweise.join(" ")}
        </Notice>
      ) : null}
      {mengen.map((v, i) => (
        <p key={i} className="pl-small" title={v.herleitung ?? undefined}>{verschiebenMengeText(v, zeilen.length)}</p>
      ))}
      <p className="pl-small">
        Die Produktion verschwindet von der bisherigen Liste und steht am neuen Tag als «eingeplant». Zurückholen: dort nochmals verschieben, oder über «Einplanen» löschen.
      </p>
    </Dialog>
  );
}
