"use client";

// Gerichte ergänzen (Auftrag Dominik 01.01.2027): gleiche Gerichte ohne Komponenten über alle Menülinien eines Anlasses
// zusammengefasst und nur einmal erfasst. Am WEF werden so aus 779 Gerichten rund 150.
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button, DataTable, Dialog, EmptyState, ItemList, Notice, SegmentedControl, Select, Skeleton, TextField, type DataTableColumn } from "@/lib/planer";
import { supabase } from "@/lib/supabase";
import { alleSeiten, teile } from "@/lib/seiten";
import { fehlerText } from "@/lib/fehler";
import { formatDatum, formatProGast } from "@/lib/format";
import { komponenteSuchen, type KomponenteWahl } from "@/lib/anlass";
import { istDessert, ohnePatisserie } from "@/lib/patisserie";
import { PatisserieHinweis, usePatisserie } from "@/components/Patisserie";
import { useStufe } from "@/components/Anmeldung";
import { darf } from "@/lib/stufe";
import { bezug, fuellDaten, totalText, type Sammel, type Zeile } from "@/lib/gerichte-sammeln";

type Vorlage = { name: string; zeilen: Zeile[] };
type Form = { s: Sammel; zeilen: Zeile[]; suche: string; vorlage: Vorlage | null; fehler: string | null };
type Wahl = { komponenten: KomponenteWahl[]; kategorien: string[] };
const wert = (e: unknown) => (e as { target: HTMLInputElement }).target.value;
const EINHEITEN = [{ value: "g", label: "g" }, { value: "ml", label: "ml" }, { value: "Stk", label: "Stk" }];

function Fuellen() {
  const id = useSearchParams().get("id") ?? "";
  const planen = darf(useStufe(), "planen");
  const { zeigen } = usePatisserie();
  const [name, setName] = useState<string | null>(null);
  const [liste, setListe] = useState<Sammel[] | null>(null);
  const [wahl, setWahl] = useState<Wahl>({ komponenten: [], kategorien: [] });
  const [ansicht, setAnsicht] = useState("offen");
  const [filter, setFilter] = useState("");
  const [f, setF] = useState<Form | null>(null);
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const [meldung, setMeldung] = useState("");
  const meldungRef = useRef<HTMLParagraphElement>(null);

  const neuLaden = useCallback(
    () =>
      alleSeiten<Sammel>((von, bis) => supabase.from("gericht_sammelliste").select("*").eq("anlass_id", id).order("anzahl", { ascending: false }).order("schluessel").order("art").order("ohne_kueche").range(von, bis)).then(
        (l) => {
          setFehler(null);
          setListe(l);
        },
        (e: Error) => setFehler(fehlerText(e)),
      ),
    [id],
  );
  const wahlLaden = useCallback(
    () =>
      Promise.all([
        alleSeiten<KomponenteWahl>((von, bis) => supabase.from("komponente").select("id, name, kategorie").order("id").range(von, bis)),
        supabase.from("kategorie").select("code").order("reihenfolge"),
      ]).then(
        ([komponenten, kat]) => setWahl({ komponenten, kategorien: (kat.data ?? []).map((k) => k.code) }),
        (e: Error) => setFehler(fehlerText(e)),
      ),
    [],
  );
  useEffect(() => {
    if (!id) return;
    supabase.from("anlass").select("name").eq("id", id).maybeSingle().then((r) => setName(r.data?.name ?? null));
    void neuLaden();
    void wahlLaden();
  }, [id, neuLaden, wahlLaden]);

  if (!id) return <Notice title="Kein Anlass gewählt">Bitte einen Anlass aus der Liste öffnen.</Notice>;

  const melden = (text: string) => {
    setMeldung(text);
    requestAnimationFrame(() => meldungRef.current?.focus());
  };

  async function oeffnen(s: Sammel) {
    setF({ s, zeilen: [], suche: "", vorlage: null, fehler: null });
    const r = await supabase.rpc("gericht_vorlage", { p_anlass: id, p_gericht: s.gericht ?? "" });
    const v = r.data ?? [];
    // Mengen pro Gast passen nicht auf eine Angabe pro kg: dann nur die Komponenten übernehmen.
    if (v.length)
      setF((alt) => (alt?.s === s ? { ...alt, vorlage: { name: v[0].vorlage, zeilen: v.map((x) => ({ komponenteId: x.komponente_id, name: x.komponente, kategorie: "", menge: s.art === "kg" || x.menge === null ? "" : String(x.menge), einheit: x.einheit })) } } : alt));
  }

  async function speichern() {
    if (!f) return;
    const d = fuellDaten(f.zeilen);
    if ("fehler" in d) return setF({ ...f, fehler: d.fehler });
    setLaeuft(true);
    const r = await supabase.rpc("gerichte_fuellen", { p_gerichte: f.s.gericht_ids ?? [], p_komponenten: d.daten });
    setLaeuft(false);
    if (r.error) return setF({ ...f, fehler: fehlerText(r.error) });
    const neu = f.zeilen.some((z) => !z.komponenteId);
    setF(null);
    await neuLaden();
    if (neu) void wahlLaden();
    melden(`${f.s.gericht}: ${r.data === 1 ? "1 Gericht" : `${r.data} Gerichte`} ergänzt. Produktion, Einkauf und Packliste rechnen neu.`);
  }

  async function nichtsZuPlanen(s: Sammel, ohne: boolean) {
    setLaeuft(true);
    for (const t of teile(s.gericht_ids ?? [])) {
      const r = await supabase.from("menuelinie_gericht").update({ ohne_kueche: ohne }).in("id", t);
      if (r.error) {
        setFehler(fehlerText(r.error));
        break;
      }
    }
    setLaeuft(false);
    await neuLaden();
    melden(ohne ? `${s.gericht}: für die Küche nichts zu planen. Zurückholen unter «Nichts zu planen».` : `${s.gericht}: wieder offen.`);
  }

  const offen = (liste ?? []).filter((s) => !s.ohne_kueche);
  const erledigt = (liste ?? []).filter((s) => s.ohne_kueche);
  const gewaehlt = ansicht === "offen" ? offen : erledigt;
  const sichtbar = ohnePatisserie(gewaehlt, zeigen, istDessert);
  const q = filter.trim().toLocaleLowerCase("de-CH");
  const zeilen = sichtbar.filter((s) => !q || `${s.gericht} ${s.gang} ${(s.linien_namen ?? []).join(" ")}`.toLocaleLowerCase("de-CH").includes(q));
  const treffer = f ? komponenteSuchen(wahl.komponenten, f.suche, 8).filter((k) => !f.zeilen.some((z) => z.komponenteId === k.id)) : [];
  const hinzu = (z: Zeile) => f && setF({ ...f, zeilen: [...f.zeilen, z], suche: "", fehler: null });
  const aendern = (i: number, teil: Partial<Zeile>) => f && setF({ ...f, zeilen: f.zeilen.map((z, n) => (n === i ? { ...z, ...teil } : z)), fehler: null });
  const je = bezug(f?.s.art ?? null);

  return (
    <>
      <header className="pl-head">
        <div>
          <div className="pl-crumb"><a href="/anlaesse/">Anlässe</a> · <a href={`/anlaesse/bearbeiten/?id=${id}`}>{name ?? "[Anlass]"}</a></div>
          <h1 className="pl-h1">Gerichte ergänzen</h1>
        </div>
      </header>
      <p className="pl-lead">
        Gerichte ohne Komponenten fehlen in Produktion, Einkauf und Packliste. Gleiche Gerichte stehen hier nur einmal: einmal erfassen, und es gilt in allen Menülinien.
      </p>
      {fehler ? <Notice role="alert" title="Das hat nicht geklappt">{fehler}</Notice> : null}
      <p className="pl-small" role="status" tabIndex={-1} ref={meldungRef}>{meldung}</p>
      {!liste && !fehler ? <Skeleton variant="zeile" rows={6} label="Gerichte werden geladen" /> : null}
      {liste ? (
        <>
          <div className="pl-actions pl-actions--unten">
            <SegmentedControl label="Ansicht" value={ansicht} onChange={setAnsicht} options={[{ value: "offen", label: `Offen (${ohnePatisserie(offen, zeigen, istDessert).length})` }, { value: "erledigt", label: `Nichts zu planen (${erledigt.length})` }]} />
            <TextField id="filter" type="search" label="Suchen" value={filter} onChange={(e) => setFilter(wert(e))} placeholder="Gericht, Gang oder Menülinie" />
          </div>
          <p className="pl-small">{zeilen.length} verschiedene, zusammen {zeilen.reduce((n, s) => n + (s.anzahl ?? 0), 0)} Gerichte. Zuoberst, was am häufigsten vorkommt.</p>
          <PatisserieHinweis anzahl={gewaehlt.length - sichtbar.length} was={["Gericht", "Gerichte"]} />
          {zeilen.length ? (
            <DataTable
              columns={([
                { key: "gericht", label: "Gericht" },
                { key: "gang", label: "Gang" },
                { key: "anzahl", label: "Kommt vor", numeric: true },
                { key: "total", label: "Total", numeric: true },
                { key: "ab", label: "Ab", numeric: true },
                { key: "linien", label: "Menülinien", detail: true },
                {
                  key: "aktion",
                  label: <span className="pl-sr">Aktionen</span>,
                  render: (r) => {
                    const s = r.s as Sammel;
                    return (
                      <span className="pl-actions">
                        <Button variant={s.ohne_kueche ? "secondary" : "primary"} disabled={laeuft} ariaLabel={`${s.gericht} erfassen`} onClick={() => void oeffnen(s)}>Erfassen</Button>
                        <Button disabled={laeuft} ariaLabel={s.ohne_kueche ? `${s.gericht} wieder offen` : `${s.gericht}: nichts zu planen`} onClick={() => void nichtsZuPlanen(s, !s.ohne_kueche)}>{s.ohne_kueche ? "Wieder offen" : "Nichts zu planen"}</Button>
                      </span>
                    );
                  },
                },
              ] as DataTableColumn[]).filter((c) => planen || c.key !== "aktion")}
              rows={zeilen.map((s) => ({ id: `${s.schluessel}|${s.art}|${s.ohne_kueche}`, s, gericht: s.gericht, gang: s.gang, anzahl: `${s.anzahl}×`, total: totalText(s), ab: s.von ? formatDatum(s.von) : "[Datum]", linien: (s.linien_namen ?? []).join(", ") }))}
            />
          ) : (
            <EmptyState title={q ? "Nichts gefunden" : ansicht === "offen" ? "Alle Gerichte haben Komponenten" : "Noch nichts markiert"} />
          )}
        </>
      ) : null}

      <Dialog
        open={f !== null}
        id="gericht-fuellen"
        title={f?.s.gericht ?? ""}
        meta={f ? `${f.s.gang} · ${f.s.anzahl}× in ${f.s.linien} Menülinien · ${totalText(f.s)}` : undefined}
        onClose={() => setF(null)}
        onCancel={(e) => laeuft && e.preventDefault()}
        actions={<><Button onClick={() => setF(null)} disabled={laeuft}>Abbrechen</Button><Button variant="primary" onClick={speichern} disabled={laeuft || !f?.zeilen.length}>{laeuft ? "Wird gespeichert …" : `In ${f?.s.anzahl === 1 ? "1 Gericht" : `${f?.s.anzahl} Gerichte`} eintragen`}</Button></>}
      >
        {f ? (
          <>
            {f.vorlage && !f.zeilen.length ? (
              <>
              <Notice tone="info" title={`Gleich erfasst in «${f.vorlage.name}»`} items={f.vorlage.zeilen.map((z, i) => <span key={i}>{z.name}: {z.menge ? formatProGast(Number(z.menge), z.einheit) : "[Menge]"}</span>)} />
              <div className="pl-actions"><Button onClick={() => setF({ ...f, zeilen: f.vorlage?.zeilen ?? [] })}>Übernehmen</Button></div>
              </>
            ) : null}
            {f.zeilen.map((z, i) => (
              <div key={i}>
                <div className="pl-head"><strong>{z.name}{z.komponenteId ? "" : " (neu)"}</strong><Button ariaLabel={`${z.name} weglassen`} onClick={() => setF({ ...f, zeilen: f.zeilen.filter((_, n) => n !== i) })}>Weglassen</Button></div>
                <div className="pl-grid-3">
                  <TextField id={`menge-${i}`} numeric label={`Menge ${je}`} value={z.menge} onChange={(e) => aendern(i, { menge: wert(e) })} hint="leer = noch unbekannt [Menge]" />
                  <Select id={`einheit-${i}`} label="Einheit" value={z.einheit} onChange={(v) => aendern(i, { einheit: v })} options={EINHEITEN} />
                  {z.komponenteId ? null : <Select id={`kategorie-${i}`} label="Kategorie" value={z.kategorie} onChange={(v) => aendern(i, { kategorie: v })} options={[{ value: "", label: "[Kategorie wählen]" }, ...wahl.kategorien.map((k) => ({ value: k, label: k }))]} />}
                </div>
              </div>
            ))}
            <TextField id="komponente-suche" type="search" label={f.zeilen.length ? "Weitere Komponente suchen" : "Komponente suchen"} value={f.suche} onChange={(e) => setF({ ...f, suche: wert(e), fehler: null })} hint="Bestehende zuerst. Antippen fügt sie hinzu." />
            {treffer.length ? <ItemList label="Gefundene Komponenten" onSelect={(k) => { const t = treffer.find((x) => x.id === k); if (t) hinzu({ komponenteId: t.id, name: t.name, kategorie: t.kategorie, menge: "", einheit: f.s.art === "Stk" ? "Stk" : "g" }); }} groups={[{ items: treffer.map((k) => ({ id: k.id, label: k.name, sub: k.kategorie })) }]} /> : null}
            {f.suche.trim().length >= 3 ? <Button icon="plus" variant="dashed" onClick={() => hinzu({ komponenteId: null, name: f.suche.trim(), kategorie: "", menge: "", einheit: f.s.art === "Stk" ? "Stk" : "g" })}>«{f.suche.trim()}» neu anlegen</Button> : null}
            {f.s.art === "kg" ? <p className="pl-small">1000 g pro kg = alles besteht aus dieser Komponente. Bei gemischten Früchten zusammen 1000 g.</p> : null}
            {f.fehler ? <Notice role="alert" title="Nicht gespeichert">{f.fehler}</Notice> : null}
          </>
        ) : null}
      </Dialog>
    </>
  );
}

export default function GerichteErgaenzen() {
  return (
    <Suspense>
      <Fuellen />
    </Suspense>
  );
}
