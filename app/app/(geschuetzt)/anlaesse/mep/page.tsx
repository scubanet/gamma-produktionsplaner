"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button, Dialog, Notice, SegmentedControl, Select, Skeleton, StatusPill, TextField } from "@/lib/planer";
import { supabase } from "@/lib/supabase";
import { alleSeiten } from "@/lib/seiten";
import { formatDatum, formatZahl } from "@/lib/format";
import { fehlerText } from "@/lib/fehler";
import { useStufe } from "@/components/Anmeldung";
import { darf } from "@/lib/stufe";
import { heuteZuerich } from "@/lib/kleinanlass";
import { kuerzelLesen, kuerzelMerken } from "@/lib/kuerzel";
import { KuerzelFeld } from "@/components/KuerzelFeld";
import { FOTO_BUCKET } from "@/lib/anrichtefoto";
import {
  MEP_KOPF, MEP_KOPF_SPALTEN, gerichtTitel, mepGerichte, mepMenge, mepStueck, mepNurPatisserie, mepRubriken, mepServices, mepStand, mepWer,
  type MepGericht, type MepKopf, type MepZeile,
} from "@/lib/mep";
import { mitnehmenGruppen, type FreieZeile, type Lagerort, type MitnehmenHaken, type MitnehmenZeile } from "@/lib/mitnehmen";
import type { OhneEtikett, Zeile } from "@/lib/packliste";

type Anlass = MepKopf & { id: string; name: string; datum: string | null; ort: string | null; gaeste: number | null };
type Notiz = { notiz: string | null; kuerzel: string | null; geaendert_am: string } | null;
type Summe = { komponente_id: string | null; komponente: string | null; einheit_total: string | null; menge: number | null; fehlend: number | null; services: number | null; erstes_datum: string | null; herleitung: string | null; stueck_g: number | null; stueck: number | null };
type Daten = { anlass: Anlass | null; notiz: Notiz; zeilen: MepZeile[]; fotos: Map<string, string> };

const LEER = "00000000-0000-0000-0000-000000000000";
const wert = (e: unknown) => (e as { target: HTMLInputElement }).target.value;

async function laden(id: string): Promise<Daten> {
  const [a, n] = await Promise.all([
    supabase.from("anlass").select(`id, name, datum, ort, gaeste, ${MEP_KOPF_SPALTEN}`).eq("id", id).maybeSingle(),
    supabase.from("mep_anlass").select("notiz, kuerzel, geaendert_am").eq("anlass_id", id).maybeSingle(),
  ]);
  if (a.error) throw a.error;
  if (n.error) throw n.error;
  const zeilen = await alleSeiten<MepZeile>((von, bis) =>
    supabase.from("mep_liste").select("*").eq("anlass_id", id).order("service_id").order("linie_gericht_id").order("linie_komponente_id").range(von, bis),
  );
  // Anrichtefoto: das neueste Foto am Katalog-Gericht (gilt für alle Anlässe) oder am eigenen Gericht des Anlasses.
  const katalog = [...new Set(zeilen.map((z) => z.gericht_id).filter((x): x is string => !!x))];
  const eigene = [...new Set(zeilen.filter((z) => !z.gericht_id && z.linie_gericht_id).map((z) => z.linie_gericht_id as string))];
  const f = await supabase
    .from("gericht_foto")
    .select("gericht_id, linie_gericht_id, pfad, erstellt_am")
    .or(`gericht_id.in.(${(katalog.length ? katalog : [LEER]).join(",")}),linie_gericht_id.in.(${(eigene.length ? eigene : [LEER]).join(",")})`)
    .order("erstellt_am", { ascending: false });
  if (f.error) throw f.error;
  const erstes = new Map<string, string>();
  for (const x of f.data ?? []) {
    const k = x.gericht_id ?? `linie:${x.linie_gericht_id}`;
    if (!erstes.has(k)) erstes.set(k, x.pfad);
  }
  const fotos = new Map<string, string>();
  if (erstes.size) {
    const u = await supabase.storage.from(FOTO_BUCKET).createSignedUrls([...erstes.values()], 60 * 60 * 8);
    if (u.error) throw u.error;
    const url = new Map((u.data ?? []).flatMap((x) => (x.signedUrl && x.path ? [[x.path, x.signedUrl] as [string, string]] : [])));
    for (const [k, pfad] of erstes) {
      const v = url.get(pfad);
      if (v) fotos.set(k, v);
    }
  }
  return { anlass: a.data as Anlass | null, notiz: n.data, zeilen, fotos };
}

type MitDaten = { fuer: string; mit: Zeile[]; ohne: OhneEtikett[]; frei: FreieZeile[]; haken: MitnehmenHaken[]; orte: Map<string, Lagerort>; ohneTabellen: boolean };
type OrtZeile = { name: string; reihenfolge: number } | null;

// Mitnehmen: Zeilen mit und ohne Etikett aus der Packliste, dazu freie Zeilen und Häkchen. Fehlen die neuen Tabellen
// noch (Migration nicht eingespielt), zeigt die Seite trotzdem alles aus der Packliste.
async function ladeMitnehmen(serviceId: string): Promise<MitDaten> {
  const [mit, ohne, frei, haken] = await Promise.all([
    supabase.from("packliste").select("*").eq("service_id", serviceId).order("produkt").order("produkt_id").order("einheit"),
    supabase.from("packliste_ohne_etikett").select("*").eq("service_id", serviceId).order("komponente").order("komponente_id"),
    supabase.from("mep_mitnehmen").select("id, was, menge, kuerzel, geaendert_am").eq("service_id", serviceId),
    supabase.from("mep_mitnehmen_haken").select("schluessel, kuerzel, erledigt_am").eq("service_id", serviceId),
  ]);
  if (mit.error) throw mit.error;
  if (ohne.error) throw ohne.error;
  // Lagerort pro Produkt (für Zeilen ohne Etikett über das Produkt der Komponente); ohne Ort sortiert die Zeile ans Ende.
  const produkte = [...new Set((mit.data ?? []).map((z) => z.produkt_id).filter((x): x is string => !!x))];
  const komponenten = [...new Set((ohne.data ?? []).map((z) => z.komponente_id).filter((x): x is string => !!x))];
  const [po, ko] = await Promise.all([
    supabase.from("produkt").select("id, kuehlstelle(name, reihenfolge)").in("id", produkte.length ? produkte : [LEER]),
    supabase.from("komponente").select("id, produkt(kuehlstelle(name, reihenfolge))").in("id", komponenten.length ? komponenten : [LEER]),
  ]);
  const orte = new Map<string, Lagerort>();
  for (const x of (po.error ? [] : po.data ?? []) as unknown as { id: string; kuehlstelle: OrtZeile }[]) if (x.kuehlstelle) orte.set(x.id, x.kuehlstelle);
  for (const x of (ko.error ? [] : ko.data ?? []) as unknown as { id: string; produkt: { kuehlstelle: OrtZeile } | null }[])
    if (x.produkt?.kuehlstelle) orte.set(x.id, x.produkt.kuehlstelle);
  return {
    fuer: serviceId,
    mit: mit.data ?? [],
    ohne: ohne.data ?? [],
    frei: frei.error ? [] : frei.data ?? [],
    haken: haken.error ? [] : haken.data ?? [],
    orte,
    ohneTabellen: !!(frei.error || haken.error),
  };
}

type FreiForm = { id: string | null; was: string; menge: string };
type GerichtForm = { g: MepGericht; geschirr: string; sauce: string; garnitur: string; notiz: string };
type KopfForm = Record<keyof MepKopf, string>;

function Mep() {
  const sp = useSearchParams();
  const router = useRouter();
  const id = sp.get("id") ?? "";
  const stufe = useStufe();
  const schreiben = stufe !== "scannen";
  const planen = darf(stufe, "planen");
  const [daten, setDaten] = useState<Daten | null>(null);
  const [hinweis, setHinweis] = useState<{ titel: string; text: string } | null>(null);
  const [meldung, setMeldung] = useState("");
  const [kuerzel, setKuerzel] = useState(() => (typeof window === "undefined" ? "" : kuerzelLesen(heuteZuerich())));
  const [gForm, setGForm] = useState<GerichtForm | null>(null);
  const [nForm, setNForm] = useState<string | null>(null);
  const [kForm, setKForm] = useState<KopfForm | null>(null);
  const [speichert, setSpeichert] = useState(false);
  const [haken, setHaken] = useState<Set<string>>(new Set());
  const anfrage = useRef(0);
  const teilWert = sp.get("teil");
  const teil = teilWert === "mitnehmen" || teilWert === "patisserie" ? teilWert : "mep";
  const [beide, setBeide] = useState(false);
  const [mitDaten, setMitDaten] = useState<MitDaten | null>(null);
  const [mitHaken, setMitHaken] = useState<Set<string>>(new Set());
  const [fForm, setFForm] = useState<FreiForm | null>(null);
  const mitAnfrage = useRef(0);
  const [summe, setSumme] = useState<{ fuer: string; zeilen: Summe[] } | null>(null);

  const neuLaden = useCallback(() => {
    const nr = ++anfrage.current;
    return laden(id).then(
      (d) => {
        if (nr === anfrage.current) setDaten(d);
      },
      (e: Error) => {
        if (nr === anfrage.current) setHinweis({ titel: "Mep-Liste nicht geladen", text: fehlerText(e) });
      },
    );
  }, [id]);

  useEffect(() => {
    if (id) neuLaden();
  }, [id, neuLaden]);

  const services = useMemo(() => mepServices(daten?.zeilen ?? []), [daten]);
  const serviceId = services.some((s) => s.id === sp.get("service")) ? (sp.get("service") as string) : services[0]?.id ?? "";
  const service = services.find((s) => s.id === serviceId) ?? null;
  const rubriken = useMemo(() => {
    const g = mepGerichte(daten?.zeilen ?? [], serviceId);
    return mepRubriken(teil === "patisserie" && !beide ? mepNurPatisserie(g) : g);
  }, [daten, serviceId, teil, beide]);

  // Patisserie: Summe pro Komponente über alle Services des Anlasses (View mep_patisserie_summe).
  useEffect(() => {
    if (!id || teil !== "patisserie" || summe?.fuer === id) return;
    let aktiv = true;
    alleSeiten<Summe>((von, bis) =>
      supabase.from("mep_patisserie_summe").select("komponente_id, komponente, einheit_total, menge, fehlend, services, erstes_datum, herleitung, stueck_g, stueck")
        .eq("anlass_id", id).order("erstes_datum").order("komponente").range(von, bis),
    ).then(
      (zeilen) => { if (aktiv) setSumme({ fuer: id, zeilen }); },
      (e: Error) => { if (aktiv) setHinweis({ titel: "Summe Patisserie nicht geladen", text: fehlerText(e) }); },
    );
    return () => { aktiv = false; };
  }, [id, teil, summe]);

  const mitNeuLaden = useCallback((sid: string) => {
    const nr = ++mitAnfrage.current;
    return ladeMitnehmen(sid).then(
      (d) => {
        if (nr === mitAnfrage.current) setMitDaten(d);
      },
      (e: Error) => {
        if (nr === mitAnfrage.current) setHinweis({ titel: "Mitnehmen nicht geladen", text: fehlerText(e) });
      },
    );
  }, []);

  useEffect(() => {
    if (serviceId) mitNeuLaden(serviceId);
  }, [serviceId, mitNeuLaden]);

  const gruppen = useMemo(
    () => (mitDaten && mitDaten.fuer === serviceId ? mitnehmenGruppen(mitDaten.mit, mitDaten.ohne, mitDaten.frei, mitDaten.haken, mitDaten.orte) : null),
    [mitDaten, serviceId],
  );

  // «Beides drucken»: Mep-Liste und Mitnehmen (auf neuem Blatt) zusammen, danach wieder nur der offene Reiter.
  useEffect(() => {
    if (!beide) return;
    const fertig = () => setBeide(false);
    window.addEventListener("afterprint", fertig, { once: true });
    const t = window.setTimeout(() => window.print(), 50);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("afterprint", fertig);
    };
  }, [beide]);

  if (!id) return <Notice title="Kein Anlass gewählt">Bitte einen Anlass aus der Liste öffnen.</Notice>;
  if (daten && !daten.anlass) return <Notice title="Anlass nicht gefunden">Den Anlass gibt es nicht oder er wurde gelöscht.</Notice>;
  const a = daten?.anlass ?? null;

  const fehler = (titel: string, e: unknown) => {
    setMeldung("");
    setHinweis({ titel, text: fehlerText(e) });
  };

  async function abhaken(k: { id: string; name: string }, an: boolean) {
    if (!service) return;
    setHaken((s) => new Set(s).add(k.id));
    const r = an
      ? await supabase.from("mep_haken").upsert({ service_id: service.id, linie_komponente_id: k.id, kuerzel: kuerzel || null })
      : await supabase.from("mep_haken").delete().eq("service_id", service.id).eq("linie_komponente_id", k.id);
    if (r.error) fehler(`${k.name} nicht gespeichert`, r.error);
    else setMeldung(an ? `${k.name}: Mep bereit.` : `${k.name}: wieder offen.`);
    await neuLaden();
    setHaken((s) => {
      const n = new Set(s);
      n.delete(k.id);
      return n;
    });
  }

  async function mitAbhaken(z: MitnehmenZeile, an: boolean) {
    if (!service) return;
    setMitHaken((s) => new Set(s).add(z.schluessel));
    const r = an
      ? await supabase.from("mep_mitnehmen_haken").upsert({ service_id: service.id, schluessel: z.schluessel, kuerzel: kuerzel || null })
      : await supabase.from("mep_mitnehmen_haken").delete().eq("service_id", service.id).eq("schluessel", z.schluessel);
    if (r.error) fehler(`${z.name} nicht gespeichert`, r.error);
    else setMeldung(an ? `${z.name}: eingepackt.` : `${z.name}: wieder offen.`);
    await mitNeuLaden(service.id);
    setMitHaken((s) => {
      const n = new Set(s);
      n.delete(z.schluessel);
      return n;
    });
  }

  async function freiSpeichern(f: FreiForm) {
    if (!service) return;
    const was = f.was.trim();
    if (!was) return fehler("Nicht gespeichert", new Error("Bitte eintragen, was mit muss."));
    setSpeichert(true);
    const werte = { was, menge: f.menge.trim() || null, kuerzel: kuerzel || null };
    const r = f.id
      ? await supabase.from("mep_mitnehmen").update(werte).eq("id", f.id).select("id")
      : await supabase.from("mep_mitnehmen").insert({ ...werte, service_id: service.id }).select("id");
    setSpeichert(false);
    if (r.error || !r.data?.length) return fehler("Nicht gespeichert", r.error ?? new Error("Keine Berechtigung"));
    setFForm(null);
    setMeldung(`${was} gespeichert.`);
    await mitNeuLaden(service.id);
  }

  async function freiLoeschen(f: FreiForm) {
    if (!service || !f.id) return;
    setSpeichert(true);
    const r = await supabase.from("mep_mitnehmen").delete().eq("id", f.id).select("id");
    setSpeichert(false);
    if (r.error || !r.data?.length) return fehler("Nicht gelöscht", r.error ?? new Error("Keine Berechtigung"));
    setFForm(null);
    setMeldung(`${f.was} gelöscht.`);
    await mitNeuLaden(service.id);
  }

  async function gerichtSpeichern(f: GerichtForm) {
    setSpeichert(true);
    const r = await supabase.from("mep_gericht").upsert({
      linie_gericht_id: f.g.id, geschirr: f.geschirr, sauce: f.sauce, garnitur: f.garnitur, notiz: f.notiz,
      // Kürzel nur, wenn die Notiz neu oder geändert ist; sonst bleibt das bisherige stehen.
      kuerzel: f.notiz.trim() !== (f.g.notiz ?? "") ? kuerzel || null : f.g.notizKuerzel,
    });
    setSpeichert(false);
    if (r.error) return fehler("Nicht gespeichert", r.error);
    setGForm(null);
    setMeldung(`${gerichtTitel(f.g).name} gespeichert.`);
    await neuLaden();
  }

  async function notizSpeichern(text: string) {
    setSpeichert(true);
    const r = await supabase.from("mep_anlass").upsert({ anlass_id: id, notiz: text, kuerzel: kuerzel || null });
    setSpeichert(false);
    if (r.error) return fehler("Notiz nicht gespeichert", r.error);
    setNForm(null);
    setMeldung("Notiz zum Anlass gespeichert.");
    await neuLaden();
  }

  async function kopfSpeichern(f: KopfForm) {
    setSpeichert(true);
    const upd = Object.fromEntries(MEP_KOPF.map((k) => [k.feld, f[k.feld].trim() || null])) as Partial<MepKopf>;
    const r = await supabase.from("anlass").update(upd).eq("id", id).select("id");
    setSpeichert(false);
    if (r.error || !r.data?.length) return fehler("Kopf nicht gespeichert", r.error ?? new Error("Keine Berechtigung"));
    setKForm(null);
    setMeldung("Kopf gespeichert.");
    await neuLaden();
  }

  const adresse = (service: string, t: string) => `/anlaesse/mep/?id=${id}&service=${service}${t === "mep" ? "" : `&teil=${t}`}`;
  const wahl = (v: string) => router.replace(adresse(v, teil));
  const zeigeMep = teil === "mep" || teil === "patisserie" || beide;
  const patisserie = teil === "patisserie" && !beide;
  const zeigeMit = teil === "mitnehmen" || beide;
  const gaesteText = service?.gaeste != null ? `${formatZahl(service.gaeste, 0)} Gäste` : "[Gäste]";

  return (
    <>
      <header className="pl-head">
        <div>
          <div className="pl-crumb">
            <a href="/anlaesse/">Anlässe</a> · {a ? <a href={`/anlaesse/bearbeiten/?id=${a.id}`}>{a.name}</a> : <Skeleton variant="zahl" />}
          </div>
          <h1 className={a ? "pl-h1 pl-h1--name" : "pl-h1"}>{a?.name ?? "Mep-Liste"}</h1>
          <div className="pl-sub">
            {teil === "mitnehmen" && !beide ? "Mitnehmen" : patisserie ? "Mep-Liste Patisserie" : "Mep-Liste"}{service ? ` · ${services.length > 1 ? `${service.name} · ` : ""}${formatDatum(service.datum ?? a?.datum ?? null)} · ${gaesteText}` : ""}
          </div>
        </div>
        <div className="pl-actions pl-print-hide">
          <Button variant="primary" onClick={() => window.print()} disabled={beide}>{teil === "mitnehmen" ? "Mitnehmen drucken" : teil === "patisserie" ? "Patisserie drucken" : "Drucken (A4)"}</Button>
          <Button onClick={() => setBeide(true)} disabled={beide || !daten}>Beides drucken</Button>
          {schreiben && daten ? <Button onClick={() => setNForm(daten.notiz?.notiz ?? "")}>Notiz zum Anlass</Button> : null}
          {planen && a ? <Button onClick={() => setKForm(Object.fromEntries(MEP_KOPF.map((k) => [k.feld, a[k.feld] ?? ""])) as KopfForm)}>Kopf bearbeiten</Button> : null}
        </div>
      </header>

      {hinweis ? <Notice role="alert" title={hinweis.titel}>{hinweis.text}</Notice> : null}
      <p className="pl-small pl-print-hide" role="status">{meldung}</p>

      {daten && a ? (
        <>
          <div className="pl-print-hide">
            <SegmentedControl
              label="Teil der Liste"
              value={teil}
              onChange={(v) => router.replace(adresse(serviceId, v))}
              options={[{ value: "mep", label: "Mep-Liste" }, { value: "patisserie", label: "Patisserie" }, { value: "mitnehmen", label: "Mitnehmen" }]}
            />
          </div>
          <div className="pl-grid-2 pl-print-hide">
            {services.length > 1 ? (
              <Select id="mep-service" label="Service" value={serviceId} onChange={wahl} options={services.map((s) => ({ value: s.id, label: `${s.name} · ${formatDatum(s.datum)} · ${s.gaeste ?? "[Gäste]"} Gäste` }))} hint="Mengen und Häkchen gelten für diesen Service; Notizen, Geschirr, Sauce und Garnitur für alle Services derselben Menülinie." />
            ) : null}
            {schreiben ? <KuerzelFeld id="mep-kuerzel" wert={kuerzel} onChange={(k) => { setKuerzel(k); kuerzelMerken(k, heuteZuerich()); }} /> : null}
          </div>

          <dl className="pl-mep-kopf">
            <div><dt>Datum</dt><dd>{formatDatum(service?.datum ?? a.datum)}</dd></div>
            <div><dt>Ort</dt><dd>{a.ort ?? <span className="pl-muted">[Ort]</span>}</dd></div>
            <div><dt>Gäste</dt><dd>{gaesteText}</dd></div>
            {MEP_KOPF.filter((k) => !k.lang).map((k) => (
              <div key={k.feld}><dt>{k.label}</dt><dd>{a[k.feld] ?? <span className="pl-muted">[{k.label}]</span>}</dd></div>
            ))}
          </dl>
          {a.wichtig ? <p className="pl-mep-hinweis"><b>Wichtig:</b> {a.wichtig}</p> : null}
          {daten.notiz?.notiz ? (
            <p className="pl-mep-hinweis pl-mep-hinweis--notiz">
              <b>Notiz zum Anlass:</b> {daten.notiz.notiz} <span className="pl-mep-wer">{mepWer(daten.notiz.kuerzel, daten.notiz.geaendert_am)}</span>
            </p>
          ) : null}

          {patisserie && summe?.fuer === id && summe.zeilen.length ? (
            <section>
              <h2 className="pl-mep-rubrik">Total pro Komponente{services.length > 1 ? ` · alle ${services.length} Services` : ""}</h2>
              <table className="pl-mep-tabelle">
                <thead>
                  <tr><th className="pl-mep-haken-spalte"></th><th>Komponente</th><th className="pl-mep-zahl">Menge total</th><th>Stück</th><th>Services</th></tr>
                </thead>
                <tbody>
                  {summe.zeilen.map((z) => (
                    <tr key={`${z.komponente_id}-${z.einheit_total}`}>
                      <td className="pl-mep-haken-spalte"></td>
                      <td>{z.komponente ?? "[Komponente]"}</td>
                      <td className="pl-mep-zahl">
                        {mepMenge(z.menge, z.einheit_total)}
                        {z.herleitung ? <span className="pl-sub">{z.herleitung}</span> : null}
                      </td>
                      <td>{mepStueck(z.stueck, z.stueck_g)}</td>
                      <td>{z.services === 1 ? "1 Service" : `${z.services ?? 0} Services`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="pl-small">
                Total = Summe der Mengen aller Services dieses Anlasses (Herleitung in der App unter jeder Menge). Stück = Menge ÷ Stückgewicht, pro Service aufgerundet
                und zusammengezählt. Das Stückgewicht erfasst du in der Systemzuteilung (Feld «Stückgewicht» bei Patisserie). Darunter die Liste pro Service.
                {summe.zeilen.some((z) => (z.fehlend ?? 0) > 0) ? " Wo bei einem Service die Menge fehlt, steht beim Total [Menge]." : ""}
              </p>
            </section>
          ) : null}

          {zeigeMep ? (
          <>
          {rubriken.length === 0 ? (
            <p className="pl-muted" role="status">
              {patisserie
                ? "In diesem Service ist keine Komponente als Patisserie markiert. Markieren: Systemzuteilung › Häkchen «Patisserie»."
                : "Für diesen Anlass sind noch keine Gerichte erfasst."}
            </p>
          ) : null}
          {rubriken.map((r, ri) => (
            <section key={`${r.rubrik}-${ri}`}>
              <h2 className="pl-mep-rubrik">{r.rubrik}</h2>
              {r.gerichte.map((g) => {
                const t = gerichtTitel(g);
                const foto = daten.fotos.get(g.gerichtId ?? `linie:${g.id}`);
                return (
                  <article key={g.id} className="pl-mep-gericht">
                    <div className="pl-mep-gericht__seite">
                      <div>
                        <span className="pl-small">Geschirr</span>
                        <div>{g.geschirr ?? <span className="pl-muted">[Geschirr]</span>}</div>
                      </div>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {foto ? <img className="pl-mep-gericht__foto" src={foto} alt={`Anrichtefoto ${t.name}`} /> : null}
                    </div>
                    <div>
                      <h3 className="pl-mep-gericht__name">{t.name}</h3>
                      {t.annahme ? <p className="pl-small"><span className="pl-assumed">{t.annahme}</span></p> : null}
                      {g.komponenten.length ? (
                        <table className="pl-mep-tabelle">
                          <thead>
                            <tr><th className="pl-mep-haken-spalte">Mep</th><th>Komponente</th><th className="pl-mep-zahl">Menge</th><th>{patisserie ? "Stück" : "System"}</th><th>Stand</th></tr>
                          </thead>
                          <tbody>
                            {g.komponenten.map((k) => {
                              const st = mepStand(k.stand);
                              const an = !!k.mepAm;
                              return (
                                <tr key={k.id}>
                                  <td className="pl-mep-haken-spalte">
                                    <label className="pl-mep-haken" title={an ? `Bereit: ${mepWer(k.mepKuerzel, k.mepAm)}` : "Mep bereit"}>
                                      <input
                                        type="checkbox"
                                        checked={an}
                                        disabled={!schreiben || haken.has(k.id)}
                                        onChange={(e) => abhaken(k, e.target.checked)}
                                        aria-label={an ? `${k.name}: Mep zurücknehmen` : `${k.name}: Mep bereit`}
                                      />
                                    </label>
                                    {an && k.mepKuerzel ? <span className="pl-small">{k.mepKuerzel}</span> : null}
                                  </td>
                                  <td>
                                    {k.name}
                                    {k.patisserie && !patisserie ? <> <StatusPill status="info">Patisserie</StatusPill></> : null}
                                  </td>
                                  <td className="pl-mep-zahl">
                                    {mepMenge(k.menge, k.einheit)}
                                    {k.herleitung ? <span className="pl-sub">{k.herleitung}</span> : null}
                                  </td>
                                  <td>{patisserie ? mepStueck(k.stueck, k.stueckG) : k.system.length ? k.system.join(", ") : "–"}</td>
                                  <td><StatusPill status={st.pill}>{st.text}</StatusPill></td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      ) : (
                        <p className="pl-muted">Keine Komponenten erfasst.</p>
                      )}
                      <div className="pl-mep-linien">
                        <span><b>Sauce:</b> <i>{g.sauce ?? ""}</i></span>
                        <span><b>Garnitur:</b> <i>{g.garnitur ?? ""}</i></span>
                      </div>
                      {g.notiz ? (
                        <p className="pl-mep-notiz"><b>Notiz:</b> {g.notiz} <span className="pl-mep-wer">{mepWer(g.notizKuerzel, g.notizAm)}</span></p>
                      ) : null}
                      {schreiben ? (
                        <div className="pl-actions pl-print-hide">
                          <Button variant="dashed" onClick={() => setGForm({ g, geschirr: g.geschirr ?? "", sauce: g.sauce ?? "", garnitur: g.garnitur ?? "", notiz: g.notiz ?? "" })}>
                            {g.notiz || g.sauce || g.garnitur || g.geschirr ? "Notiz, Sauce, Garnitur ändern" : "Notiz, Sauce, Garnitur"}
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  </article>
                );
              })}
            </section>
          ))}

          <p className="pl-small">
            Menge = Menge pro Gast × Gäste des Services × Anteil des Gerichts (Herleitung in der App unter jeder Menge). Stand aus dem Küchenpass; abgehakt wird die
            Produktion weiterhin dort. Das Kästchen «Mep» ist freiwillig und gilt nur für diesen Service. Platzhalter in eckigen Klammern sind noch nicht erfasst.
          </p>
          </>
          ) : null}

          {zeigeMit ? (
            <section className={beide ? "pl-print-umbruch" : undefined} aria-label="Mitnehmen">
              {beide ? <h2 className="pl-mep-rubrik">Mitnehmen · {a.name}</h2> : null}
              {mitDaten?.ohneTabellen ? (
                <Notice title="Häkchen und eigene Zeilen noch nicht eingerichtet">Die Liste aus der Packliste stimmt; abhaken und eigene Zeilen gehen, sobald die Datenbank ergänzt ist.</Notice>
              ) : null}
              {!gruppen ? (
                <Skeleton variant="zeile" label="Mitnehmen wird geladen" />
              ) : gruppen.length === 0 ? (
                <p className="pl-muted" role="status">Für diesen Service steht noch nichts auf der Packliste.</p>
              ) : (
                gruppen.map((g) => (
                  <section key={g.titel}>
                    <h2 className="pl-mep-rubrik">{g.titel} <span className="pl-mep-wer">{g.zeilen.length}</span></h2>
                    <p className="pl-small pl-print-hide">{g.erklaerung}</p>
                    <table className="pl-mep-tabelle">
                      <thead>
                        <tr><th className="pl-mep-haken-spalte">Dabei</th><th>Was</th><th className="pl-mep-zahl">Menge</th><th>Hinweis</th><th>Stand</th></tr>
                      </thead>
                      <tbody>
                        {g.zeilen.map((z) => {
                          const an = !!z.haken;
                          return (
                            <tr key={z.schluessel}>
                              <td className="pl-mep-haken-spalte">
                                <label className="pl-mep-haken" title={an ? `Eingepackt: ${mepWer(z.haken?.kuerzel ?? null, z.haken?.erledigt_am ?? null)}` : "Eingepackt"}>
                                  <input
                                    type="checkbox"
                                    checked={an}
                                    disabled={!schreiben || mitHaken.has(z.schluessel) || !!mitDaten?.ohneTabellen}
                                    onChange={(e) => mitAbhaken(z, e.target.checked)}
                                    aria-label={an ? `${z.name}: zurücknehmen` : `${z.name}: eingepackt`}
                                  />
                                </label>
                                {an && z.haken?.kuerzel ? <span className="pl-small">{z.haken.kuerzel}</span> : null}
                              </td>
                              <td>{z.name}</td>
                              <td className="pl-mep-zahl">
                                {z.menge || <span className="pl-muted">–</span>}
                                {z.herleitung ? <span className="pl-sub">{z.herleitung}</span> : null}
                              </td>
                              <td>
                                {[z.lagerort, z.hinweis].filter(Boolean).join(" · ")}
                                {z.frei && schreiben ? (
                                  <span className="pl-print-hide"> <Button variant="dashed" onClick={() => setFForm({ id: z.frei!.id, was: z.frei!.was, menge: z.frei!.menge ?? "" })}>Ändern</Button></span>
                                ) : null}
                              </td>
                              <td>{z.stand ? <StatusPill status={z.stand.pill}>{z.stand.text}</StatusPill> : null}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </section>
                ))
              )}
              {schreiben && gruppen && !mitDaten?.ohneTabellen ? (
                <div className="pl-actions pl-print-hide">
                  <Button variant="dashed" onClick={() => setFForm({ id: null, was: "", menge: "" })}>Zeile hinzufügen</Button>
                </div>
              ) : null}
              <p className="pl-small">
                Mit Etikett und ohne Etikett kommen aus der Packliste dieses Services (Menge = Bedarf, Stand aus der Scan-App), sortiert nach Lagerort; ohne Lagerort am Schluss. Das Kästchen «Dabei» ist freiwillig
                und gilt nur für diesen Service. Eigene Zeilen für alles, was das System nicht kennt.
              </p>
            </section>
          ) : null}
        </>
      ) : hinweis ? (
        <p className="pl-muted" role="status">Keine Daten.</p>
      ) : (
        <Skeleton variant="zeile" label="Mep-Liste wird geladen" />
      )}

      {fForm ? (
        <Dialog
          open
          id="mep-mitnehmen"
          title={fForm.id ? "Zeile ändern" : "Zeile hinzufügen"}
          meta={service ? `Mitnehmen · ${service.name}` : "Mitnehmen"}
          onClose={() => setFForm(null)}
          actions={
            <>
              {fForm.id ? <Button onClick={() => freiLoeschen(fForm)} disabled={speichert}>Löschen</Button> : null}
              <Button onClick={() => setFForm(null)} disabled={speichert}>Abbrechen</Button>
              <Button variant="primary" onClick={() => freiSpeichern(fForm)} disabled={speichert}>{speichert ? "Wird gespeichert …" : "Speichern"}</Button>
            </>
          }
        >
          <TextField id="mep-mitnehmen-was" label="Was" value={fForm.was} onChange={(e) => setFForm({ ...fForm, was: wert(e) })} placeholder="z.B. Zitronen" />
          <TextField id="mep-mitnehmen-menge" label="Menge" value={fForm.menge} onChange={(e) => setFForm({ ...fForm, menge: wert(e) })} placeholder="z.B. 2 kg" hint="Freier Text, wird nicht gerechnet." />
        </Dialog>
      ) : null}

      {gForm ? (
        <Dialog
          open
          id="mep-gericht"
          title={gerichtTitel(gForm.g).name}
          meta="Gilt für alle Services dieser Menülinie"
          onClose={() => setGForm(null)}
          actions={
            <>
              <Button onClick={() => setGForm(null)} disabled={speichert}>Abbrechen</Button>
              <Button variant="primary" onClick={() => gerichtSpeichern(gForm)} disabled={speichert}>{speichert ? "Wird gespeichert …" : "Speichern"}</Button>
            </>
          }
        >
          <TextField id="mep-geschirr" label="Geschirr" value={gForm.geschirr} onChange={(e) => setGForm({ ...gForm, geschirr: wert(e) })} placeholder="z.B. Platte gold rund" />
          <TextField id="mep-sauce" label="Sauce" value={gForm.sauce} onChange={(e) => setGForm({ ...gForm, sauce: wert(e) })} />
          <TextField id="mep-garnitur" label="Garnitur" value={gForm.garnitur} onChange={(e) => setGForm({ ...gForm, garnitur: wert(e) })} />
          <TextField id="mep-notiz" label="Notiz" multiline rows={4} value={gForm.notiz} onChange={(e) => setGForm({ ...gForm, notiz: wert(e) })} hint={kuerzel ? `Wird mit deinem Kürzel ${kuerzel} gespeichert und mitgedruckt.` : "Wird mitgedruckt. Kürzel oben eintragen, damit man sieht, von wem sie ist."} />
        </Dialog>
      ) : null}

      {nForm !== null ? (
        <Dialog
          open
          id="mep-notiz-anlass"
          title="Notiz zum Anlass"
          meta="Steht oben auf der Mep-Liste und wird mitgedruckt"
          onClose={() => setNForm(null)}
          actions={
            <>
              <Button onClick={() => setNForm(null)} disabled={speichert}>Abbrechen</Button>
              <Button variant="primary" onClick={() => notizSpeichern(nForm)} disabled={speichert}>{speichert ? "Wird gespeichert …" : "Speichern"}</Button>
            </>
          }
        >
          <TextField id="mep-notiz-text" label="Notiz" multiline rows={5} value={nForm} onChange={(e) => setNForm(wert(e))} hint={kuerzel ? `Mit deinem Kürzel ${kuerzel}.` : "Kürzel oben eintragen, damit man sieht, von wem sie ist."} />
        </Dialog>
      ) : null}

      {kForm ? (
        <Dialog
          open
          id="mep-kopf"
          title="Kopf der Mep-Liste"
          meta="Wie im MEP-Sheet aus Bp Event"
          onClose={() => setKForm(null)}
          actions={
            <>
              <Button onClick={() => setKForm(null)} disabled={speichert}>Abbrechen</Button>
              <Button variant="primary" onClick={() => kopfSpeichern(kForm)} disabled={speichert}>{speichert ? "Wird gespeichert …" : "Speichern"}</Button>
            </>
          }
        >
          {MEP_KOPF.map((k) => (
            <TextField
              key={k.feld}
              id={`mep-kopf-${k.feld}`}
              label={k.label}
              multiline={k.lang || k.feld === "allergien"}
              rows={k.lang ? 4 : 2}
              value={kForm[k.feld]}
              onChange={(e) => setKForm({ ...kForm, [k.feld]: wert(e) })}
              placeholder={k.feld === "ablauf" ? "z.B. Apéro 18:00 · Dinner 19:00 · Schluss ca. 24:00" : undefined}
            />
          ))}
        </Dialog>
      ) : null}
    </>
  );
}

export default function MepListe() {
  return (
    <Suspense>
      <Mep />
    </Suspense>
  );
}
