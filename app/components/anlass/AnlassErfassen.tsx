"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Dialog, Notice, Select, TextField } from "@/lib/planer";
import { supabase } from "@/lib/supabase";
import { alleSeiten } from "@/lib/seiten";
import { ERFASSEN_LEER, PRODUKTION, STATUS, erfassenAufruf, fehlerText, type Erfassen } from "@/lib/anlass";
import { importGerichte, importZeilen, type BpEntwurf, type BpMepKopf, type ImportZeile } from "@/lib/bp-import";
import type { KomponenteEintrag } from "@/lib/komponenten-abgleich";
import { ImportListe, PdfWahl, type KatalogEintrag } from "@/components/anlass/PdfImport";

export type Vorlage = { id: string; name: string };

const wert = (e: unknown) => (e as { target: HTMLInputElement }).target.value;
const PDF = "__pdf";
/** Gänge, die es im Katalog immer gibt; dazu die Gänge der Katalog-Gerichte. */
const GAENGE = ["Vorspeise", "Suppe", "Hauptgang", "Dessert", "Brot", "Spezialität"];

/**
 * Dialog «Anlass erfassen»: leer beginnen, einen bestehenden Anlass kopieren oder aus einem PDF von Bp Event
 * (MEP-Sheet, Auftragsbestätigung) übernehmen. Nach dem Speichern öffnet sich der neue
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
  // PDF-Import: gelesene Datei, Hinweise für die Bemerkung und Prüfliste der Gerichte.
  const [pdf, setPdf] = useState(false);
  const [datei, setDatei] = useState("");
  const [bemerkung, setBemerkung] = useState("");
  // Kopf der Mep-Liste aus dem PDF (Abfahrt, Köche, Allergien …).
  const [mepKopf, setMepKopf] = useState<BpMepKopf | null>(null);
  const [zeilen, setZeilen] = useState<ImportZeile[]>([]);
  // Bestehende Komponenten liessen sich nicht laden: dann sagt der Dialog das, statt alles als neu zu zeigen.
  const [abgleichFehlt, setAbgleichFehlt] = useState(false);
  const [katalog, setKatalog] = useState<KatalogEintrag[] | null>(null);
  const gaenge = [...new Set([...GAENGE, ...(katalog ?? []).map((k) => k.gang).filter((g): g is string => !!g)])];
  const set = (teil: Partial<Erfassen>) => {
    setE((x) => ({ ...x, ...teil }));
    setFehler(null);
  };

  // Saisons nur für «in Wellen» nötig, aber klein genug, um sie gleich zu laden.
  useEffect(() => {
    supabase.from("saison").select("id, name").order("name").then((r) => setSaisons(r.data ?? []));
  }, []);

  function quelle(v: string) {
    setPdf(v === PDF);
    set({ vorlage: v === PDF ? "" : v });
    if (v === PDF && !katalog) katalogLaden();
  }

  async function katalogLaden(): Promise<KatalogEintrag[]> {
    // Gerichtkatalog wächst gegen 1000 Zeilen: seitenweise. Schlägt das Laden fehl, bleibt die Auswahl leer wie bisher.
    const r = await alleSeiten<KatalogEintrag>((von, bis) => supabase.from("gericht_katalog").select("id, name, gang").order("name").order("id").range(von, bis)).catch(() => []);
    setKatalog(r);
    return r;
  }

  async function komponentenLaden(): Promise<KomponenteEintrag[]> {
    return alleSeiten<KomponenteEintrag>((von, bis) => supabase.from("komponente").select("id, name, kategorie").order("id").range(von, bis));
  }

  async function gelesen(x: BpEntwurf, name: string) {
    const [kat, komponenten] = await Promise.all([katalog ?? katalogLaden(), komponentenLaden().catch(() => null)]);
    setAbgleichFehlt(!komponenten);
    setDatei(name);
    setBemerkung(x.bemerkung);
    setMepKopf(x.mep);
    setZeilen(importZeilen(x, kat, [...new Set([...GAENGE, ...kat.map((k) => k.gang).filter((g): g is string => !!g)])], komponenten ?? []));
    set({
      name: x.name || e.name,
      datum: x.datum || e.datum,
      gaeste: x.gaeste ? String(x.gaeste) : e.gaeste,
      kunde: x.kunde || e.kunde,
      ort: x.ort || e.ort,
    });
  }

  async function speichern() {
    const a = erfassenAufruf(e);
    if ("fehler" in a) return setFehler(a.fehler);
    let r;
    if (pdf && a.fn === "anlass_anlegen") {
      if (!datei) return setFehler("Zuerst das PDF wählen, oder oben «leerem Anlass» wählen.");
      const g = importGerichte(zeilen);
      if ("fehler" in g) return setFehler(g.fehler);
      const k = a.args;
      setSpeichert(true);
      r = await supabase.rpc("anlass_importieren", {
        p_kopf: {
          name: k.p_name, datum: k.p_datum, gaeste: k.p_gaeste, produktion: k.p_produktion, saison_id: k.p_saison ?? null,
          kunde: k.p_kunde ?? null, ort: k.p_ort ?? null, status: k.p_status, bemerkung: `${bemerkung}; Datei: ${datei}`,
          ...(mepKopf ?? {}),
        },
        p_gerichte: g.gerichte,
      });
    } else {
      setSpeichert(true);
      r = a.fn === "anlass_anlegen" ? await supabase.rpc("anlass_anlegen", a.args) : await supabase.rpc("anlass_kopieren", a.args);
    }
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
      title={kopie ? "Anlass kopieren" : pdf ? "Anlass aus PDF" : "Anlass erfassen"}
      meta={kopie ? `Vorlage: ${vorlageName ?? "[Anlass]"}` : "Legt den Anlass mit Menülinie «Menü» und einem Service an"}
      onClose={onClose}
      onCancel={(ev) => speichert && ev.preventDefault()}
      actions={
        <>
          <Button onClick={onClose} disabled={speichert}>Abbrechen</Button>
          <Button variant="primary" onClick={speichern} disabled={speichert}>
            {speichert ? "Wird angelegt …" : kopie ? "Kopie anlegen" : pdf ? "Anlass mit Gerichten anlegen" : "Anlass anlegen"}
          </Button>
        </>
      }
    >
      <div className="pl-grid-2">
        <Select
          id="erfassen-vorlage"
          label="Beginnen mit"
          value={pdf ? PDF : e.vorlage}
          onChange={quelle}
          options={[
            { value: "", label: "leerem Anlass" },
            { value: PDF, label: "PDF aus Bp Event" },
            ...vorlagen.map((v) => ({ value: v.id, label: `Kopie von ${v.name}` })),
          ]}
          hint={kopie ? "übernimmt Menü, Mengen pro Gast, Services und Geschirr" : pdf ? "MEP-Sheet oder Auftragsbestätigung" : "Gerichte danach im Anlass hinzufügen"}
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
      {pdf ? <PdfWahl datei={datei} onGelesen={gelesen} /> : null}
      {pdf && datei && abgleichFehlt ? <Notice role="alert" title="Bestehende Komponenten nicht geladen">Das PDF bitte nochmals wählen, sonst kommen eigene Gerichte ohne Komponenten in den Anlass.</Notice> : null}
      {pdf && datei ? <ImportListe zeilen={zeilen} onChange={setZeilen} katalog={katalog ?? []} gaenge={gaenge} /> : null}
      {kopie ? <p className="pl-small">Kunde, Ort, Produktion und Saison kommen aus der Vorlage und lassen sich danach im Anlass ändern. Nicht kopiert werden Nummer, Karten, Personal, Geräte, Kosten und alles aus Produktion und Scannen.</p> : null}
      {fehler ? <Notice role="alert" title="Nicht angelegt">{fehler}</Notice> : null}
    </Dialog>
  );
}
