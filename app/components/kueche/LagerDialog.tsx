"use client";

import { useEffect, useMemo, useState } from "react";
import { Button, Dialog, ItemList, Notice, SegmentedControl, Select, Skeleton, TextField } from "@/lib/planer";
import { useStufe } from "@/components/Anmeldung";
import { StueckGewicht, useStueckGewicht } from "@/components/kueche/StueckGewicht";
import { ETIKETT_EINHEITEN } from "@/lib/etikett";
import { supabase } from "@/lib/supabase";
import { alleSeiten } from "@/lib/seiten";
import { fehlerText } from "@/lib/fehler";
import { formatDatum, formatMengeLesbar } from "@/lib/format";
import { einheitLabel } from "@/lib/stueck";
import { darf } from "@/lib/stufe";
import { lagerEingabe, lagerNeuesProdukt, neuMoeglich, produktCode, produktSuchen, schonEingeplant, type LagerFormular, type LagerProdukt, type LagerZeile } from "@/lib/lagerproduktion";

type Frueher = { id: string; menge: number; einheit: string; tag: string; erledigt_am: string | null };

const wert = (e: unknown) => (e as { target: HTMLInputElement }).target.value;

/**
 * Ein Produkt ans Lager einplanen oder eine offene Lagerproduktion ändern: Produkt, Menge, Produktionstag, Bemerkung.
 * Für «Heute» («Produkt einplanen», Wunsch Dominik 25.12.2026) und den Küchenpass «Lager». Bestehende Produkte stehen
 * zuerst, auch bei anderer Schreibweise; ein neues legt nur an, wer planen darf.
 */
export function LagerDialog({ zeile, tag, onClose, onGespeichert }: { zeile: LagerZeile | null; tag: string; onClose: () => void; onGespeichert: (text: string) => void }) {
  const planen = darf(useStufe(), "planen");
  const [offen, setOffen] = useState(true);
  const [produkte, setProdukte] = useState<LagerProdukt[] | null>(null);
  const [kategorien, setKategorien] = useState<string[]>([]);
  const [suche, setSuche] = useState("");
  const [neu, setNeu] = useState(false);
  const [kategorie, setKategorie] = useState("");
  const [frueher, setFrueher] = useState<{ komponente: string; zeilen: Frueher[] } | null>(null);
  const [f, setF] = useState<LagerFormular>(() => ({
    komponente: zeile?.komponente_id ?? "",
    menge: zeile?.menge != null ? String(zeile.menge) : "",
    einheit: zeile?.einheit ?? "kg",
    tag: zeile?.tag ?? tag,
    bemerkung: zeile?.bemerkung ?? "",
  }));
  const [fehler, setFehler] = useState<string | null>(null);
  const [speichert, setSpeichert] = useState(false);
  const stueck = useStueckGewicht(f.komponente);

  useEffect(() => {
    let gilt = true;
    alleSeiten<LagerProdukt>((von, bis) => supabase.from("komponente").select("id, name, kategorie, produkt(nr)").not("produkt_id", "is", null).order("name").order("id").range(von, bis)).then(
      (k) => gilt && setProdukte(k),
      (e: Error) => gilt && setFehler(fehlerText(e)),
    );
    supabase.from("kategorie").select("code").order("reihenfolge").then(({ data }) => gilt && setKategorien((data ?? []).map((k) => k.code)));
    return () => {
      gilt = false;
    };
  }, []);

  // Frühere Lagerproduktionen des Produkts: Hinweis, wenn schon etwas offen ist, und die gewohnte Einheit als Vorgabe.
  useEffect(() => {
    if (!f.komponente) return;
    let gilt = true;
    supabase.from("lagerproduktion").select("id, menge, einheit, tag, erledigt_am").eq("komponente_id", f.komponente).order("tag", { ascending: false }).limit(50).then(({ data }) => {
      if (!gilt || !data) return;
      setFrueher({ komponente: f.komponente, zeilen: data });
      if (!zeile && data[0]) setF((alt) => (alt.menge ? alt : { ...alt, einheit: data[0].einheit }));
    });
    return () => {
      gilt = false;
    };
  }, [f.komponente, zeile]);

  const set = (teil: Partial<LagerFormular>) => setF((alt) => ({ ...alt, ...teil }));
  const gewaehlt = produkte?.find((k) => k.id === f.komponente);
  const treffer = useMemo(() => produktSuchen(produkte ?? [], suche), [produkte, suche]);
  const anlegbar = planen && !zeile && !!produkte && neuMoeglich(produkte, suche);
  const doppelt = frueher?.komponente === f.komponente ? schonEingeplant(frueher.zeilen.filter((z) => !z.erledigt_am && z.id !== zeile?.id)) : null;

  function waehlen(id: string) {
    setNeu(false);
    setSuche("");
    setFehler(null);
    set({ komponente: id });
  }

  async function speichern() {
    const fertig = (name: string, a: { menge: number; einheit: string; tag: string }) => onGespeichert(`${name}: ${formatMengeLesbar(a.menge, a.einheit)} ${zeile ? "geändert" : `für ${formatDatum(a.tag)} eingeplant`}.`);
    if (neu) {
      const n = lagerNeuesProdukt(suche, kategorie, f);
      if ("fehler" in n) return setFehler(n.fehler);
      setSpeichert(true);
      setFehler(null);
      const r = await supabase.rpc("lagerproduktion_neues_produkt", { p_name: n.name, p_kategorie: n.kategorie, p_menge: n.menge, p_einheit: n.einheit, p_tag: n.tag, p_bemerkung: n.bemerkung ?? undefined });
      setSpeichert(false);
      return r.error ? setFehler(fehlerText(r.error)) : fertig(n.name, n);
    }
    const a = lagerEingabe(f);
    if ("fehler" in a) return setFehler(a.fehler);
    setSpeichert(true);
    setFehler(null);
    const gewichtFehler = a.einheit === "Stk" ? await stueck.speichern() : null;
    if (gewichtFehler) {
      setSpeichert(false);
      return setFehler(gewichtFehler);
    }
    const r = zeile?.id
      ? await supabase.from("lagerproduktion").update(a).eq("id", zeile.id).select("id")
      : await supabase.from("lagerproduktion").insert(a).select("id");
    setSpeichert(false);
    if (r.error) return setFehler(fehlerText(r.error));
    if (!r.data?.length) return setFehler("Nicht gespeichert: keine Berechtigung.");
    fertig(gewaehlt?.name ?? "Produkt", a);
  }

  return (
    <Dialog
      open={offen}
      id="lagerproduktion"
      title={zeile ? "Lagerproduktion ändern" : "Produkt einplanen"}
      meta="Geht ans Lager, ohne Anlass; steht ab dem Produktionstag auf «Heute»"
      onClose={onClose}
      onCancel={(e) => speichert && e.preventDefault()}
      actions={
        <>
          <Button onClick={() => setOffen(false)} disabled={speichert}>Abbrechen</Button>
          <Button variant="primary" onClick={speichern} disabled={speichert || !produkte}>{speichert ? "Wird gespeichert …" : zeile ? "Speichern" : "Einplanen"}</Button>
        </>
      }
    >
      {fehler ? <Notice role="alert" title={produkte ? "Nicht gespeichert" : "Produkte nicht geladen"}>{fehler}</Notice> : null}
      {!produkte ? (
        fehler ? null : <Skeleton variant="zeile" label="Produkte werden geladen" />
      ) : (
        <>
          <TextField
            id="lager-produkt-suche"
            type="search"
            label={neu ? "Name des neuen Produkts" : "Produkt"}
            value={suche}
            onChange={(e) => {
              // Neue Suche: die alte Wahl gilt nicht mehr, sonst wird aus Versehen das vorige Produkt eingeplant.
              setSuche(wert(e));
              set({ komponente: "" });
              setFehler(null);
            }}
            placeholder="Name, Kategorie oder P-Nummer"
            hint={neu ? undefined : gewaehlt ? `Gewählt: ${gewaehlt.name} · ${produktCode(gewaehlt.produkt?.nr)}` : "Name eintippen und unten antippen"}
          />
          {treffer.length ? (
            <ItemList
              label={neu ? "Ähnliche bestehende Produkte" : "Gefundene Produkte"}
              value={neu ? undefined : f.komponente}
              onSelect={waehlen}
              groups={[{ title: neu ? "Gibt es schon? Antippen statt neu anlegen" : undefined, items: treffer.map((k) => ({ id: k.id, label: k.name, sub: `${produktCode(k.produkt?.nr)} · ${k.kategorie}` })) }]}
            />
          ) : null}
          {suche.trim() && !treffer.length && !neu ? <p className="pl-small" role="status">Kein Produkt gefunden.{planen ? "" : " Neue Produkte legt ein Planer an."}</p> : null}
          {anlegbar && !neu ? (
            <Button icon="plus" variant="dashed" onClick={() => { setNeu(true); set({ komponente: "" }); }}>{`«${suche.trim()}» neu anlegen`}</Button>
          ) : null}
          {neu ? (
            <Select
              id="lager-kategorie"
              label="Kategorie"
              value={kategorie}
              onChange={(v: string) => setKategorie(v)}
              options={[{ value: "", label: "Bitte wählen" }, ...kategorien.map((k) => ({ value: k, label: k }))]}
              hint="Rezept, Lagerung und Haltbarkeit danach in der Systemzuteilung festlegen"
            />
          ) : null}
          {doppelt ? <Notice role="status" title="Schon auf der Liste">{doppelt}</Notice> : null}
          <div>
            <div className="pl-label">Einheit</div>
            <SegmentedControl label="Einheit der geplanten Menge" value={f.einheit} onChange={(e: string) => set({ einheit: e })} options={ETIKETT_EINHEITEN} />
          </div>
          <div className="pl-grid-2">
            <TextField id="lager-menge" label={`Menge in ${einheitLabel(f.einheit)}`} numeric value={f.menge} onChange={(e) => set({ menge: wert(e) })} hint={f.einheit === "Stk" ? "z. B. 3000" : "z. B. 12.5"} required />
            <TextField id="lager-tag" type="date" label="Produktionstag" value={f.tag} onChange={(e) => set({ tag: wert(e) })} hint="auch früher zum Nachtragen" required />
            <TextField id="lager-bemerkung" label="Bemerkung" value={f.bemerkung} onChange={(e) => set({ bemerkung: wert(e) })} hint="optional, z. B. «4 Beutel à 500 g»" />
          </div>
          {f.einheit === "Stk" && f.komponente ? <StueckGewicht stand={stueck} menge={f.menge} /> : null}
        </>
      )}
    </Dialog>
  );
}
