"use client";

import { PatisserieHinweis, usePatisserie } from "@/components/Patisserie";
import { istDessert, ohnePatisserie } from "@/lib/patisserie";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button, Card, Chip, DataTable, ItemList, Notice, RecipeGroups, SegmentedControl, Select, TextField, Skeleton, EmptyState } from "@/lib/planer";
import { merken, useGemerkt } from "@/lib/zwischenspeicher";
import { supabase } from "@/lib/supabase";
import { suchen } from "@/lib/suche";
import { PlanungKarte } from "@/components/rezepte/PlanungKarte";
import { RezeptStatus } from "@/components/rezepte/RezeptStatus";
import { formatGramm, formatMinuten, formatZahl } from "@/lib/format";
import {
  backformText, backformZuWert, basisZutat, besonderesZeilen, druckTitel, druckZeile, ergibtText, geraete, gruppenAnzeige, istGericht, listenSub, nachStatus, STATUS_ALLE, STATUS_FILTER, voreinstellungen, wertAusEingabe,
  type Backform, type Faktor, type Gruppe, type KomponenteSkaliert, type Punkt, type Rezept, type Schritt, type Zutat,
} from "@/lib/rezepte";
import { fehlerText } from "@/lib/fehler";
import { heuteIso } from "@/lib/offerte";
import { useStufe } from "@/components/Anmeldung";
import { darf, sichtbar } from "@/lib/stufe";
import { Seitenzweck } from "@/components/Seitenzweck";

type Zeit = { aktiv_min: number | null; unbeaufsichtigt_min: number | null };
type Details = { gruppen: Gruppe[]; schritte: Schritt[]; zeit: Zeit | null; offen: Punkt[]; backformen: Backform[] };
type Skaliert = { faktor: Faktor | null; zutaten: Zutat[]; komponenten: KomponenteSkaliert[]; zeiten: Map<string, Zeit> };
/** Ergebnis eines Ladevorgangs, gebunden an seinen Schlüssel (Rezept bzw. Rezept + Wert). */
type Geladen<T> = { schluessel: string } & ({ daten: T; fehler?: undefined } | { daten?: undefined; fehler: string });

const LEER_UUID = "00000000-0000-0000-0000-000000000000";

async function rezepteLaden(): Promise<Rezept[]> {
  const r = await supabase
    .from("rezept")
    .select("id, slug, typ, name, untertitel, kategorie, quelle, basis_portionen, portion_g, ergibt_g, status, ergibt_annahme, portionen_annahme, chargengroesse, besonderes, geaendert_am")
    .order("name");
  if (r.error) throw r.error;
  return r.data;
}

async function detailsLaden(id: string): Promise<Details> {
  const g = await supabase.from("zutatengruppe").select("id, titel, reihenfolge").eq("rezept_id", id);
  if (g.error) throw g.error;
  const ids = g.data.map((x) => x.id);
  const [s, z, o, b] = await Promise.all([
    supabase
      .from("schritt")
      .select("id, gruppe_id, text, reihenfolge, temperatur_c, aktiv_min, unbeaufsichtigt_min, haccp, annahme, geraet(name)")
      .in("gruppe_id", ids.length ? ids : [LEER_UUID]),
    supabase.from("rezept_zeit").select("aktiv_min, unbeaufsichtigt_min").eq("rezept_id", id).maybeSingle(),
    supabase.from("offener_punkt").select("id, text").eq("rezept_id", id).eq("erledigt", false),
    supabase.from("rezept_backform").select("id, name, laenge_mm, breite_mm, hoehe_mm, portionen, herleitung, annahme, reihenfolge").eq("rezept_id", id),
  ]);
  for (const x of [s, z, o, b]) if (x.error) throw x.error;
  return { gruppen: g.data, schritte: (s.data ?? []) as unknown as Schritt[], zeit: z.data, offen: o.data ?? [], backformen: b.data ?? [] };
}

async function skalieren(r: Rezept, wert: number): Promise<Skaliert> {
  const [f, z, k] = await Promise.all([
    supabase.rpc("rezept_faktor", { p_rezept: r.id, p_wert: wert }),
    supabase.rpc("rezept_zutaten_skaliert", { p_rezept: r.id, p_wert: wert }),
    istGericht(r) ? supabase.rpc("rezept_komponenten_skaliert", { p_rezept: r.id, p_wert: wert }) : Promise.resolve({ data: [], error: null }),
  ]);
  for (const x of [f, z, k]) if (x.error) throw x.error;
  const komponenten = (k.data ?? []) as KomponenteSkaliert[];
  const zeiten = new Map<string, Zeit>();
  if (komponenten.length) {
    // seiten: klein (Zeiten der Komponenten eines Rezepts)
    const t = await supabase.from("rezept_zeit").select("rezept_id, aktiv_min, unbeaufsichtigt_min").in("rezept_id", komponenten.map((x) => x.komponente_id));
    if (t.error) throw t.error;
    for (const x of t.data) if (x.rezept_id) zeiten.set(x.rezept_id, x);
  }
  return { faktor: f.data?.[0] ?? null, zutaten: z.data ?? [], komponenten, zeiten };
}

function Rezeptbibliothek() {
  const router = useRouter();
  const stufe = useStufe();
  const preise = darf(stufe, "preise");
  const pflegen = sichtbar(stufe, "/rezepte/bearbeiten");
  const parameter = useSearchParams();
  const slug = parameter.get("r");
  // Nach dem Speichern leitet die Pflegeseite mit gespeichert=1 hierher; beim nächsten Wechsel des Rezepts ist der Hinweis weg.
  const gespeichert = parameter.get("gespeichert") === "1";
  // Aus dem Küchenpass geöffnet (gleiches Fenster): Rückweg zur selben Welle.
  const welleZurueck = parameter.get("von") === "kueche" ? Number(parameter.get("welle")) : NaN;
  // Rückweg in den Küchenpass «Alle», einen Kleinanlass oder «Lager».
  const passAnsicht = parameter.get("von") === "kueche" ? parameter.get("ansicht") : null;
  const passAnlass = parameter.get("anlass");
  const anlaesseZurueck =
    passAnsicht === "alle" ? "/kueche/" : passAnsicht === "lager" ? "/kueche/?ansicht=lager" : passAnsicht === "anlaesse" ? `/kueche/?ansicht=anlaesse${passAnlass ? `&anlass=${encodeURIComponent(passAnlass)}` : ""}` : null;
  // Aus der Tagesliste «Heute» geöffnet: Rückweg zum selben Tag.
  const heuteTag = parameter.get("von") === "heute" ? parameter.get("tag") : null;
  const heuteZurueck = parameter.get("von") === "heute" ? (heuteTag && /^\d{4}-\d{2}-\d{2}$/.test(heuteTag) ? `/heute/?tag=${heuteTag}` : "/heute/") : null;
  const zurueckHref = Number.isInteger(welleZurueck) && welleZurueck > 0 ? `/kueche/?welle=${welleZurueck}` : anlaesseZurueck;
  const [rezepte, setRezepte] = useState<Rezept[] | null>(null);
  const [listenFehler, setListenFehler] = useState<string | null>(null);
  const [suche, setSuche] = useState("");
  // Der Leitstand verlinkt mit ?status=offen (nicht freigegeben).
  const [statusFilter, setStatusFilter] = useState(() => (STATUS_FILTER.some((s) => s.value === parameter.get("status")) ? (parameter.get("status") as string) : STATUS_ALLE));
  // Nur Admins dürfen freigeben; die Datenbank prüft das beim Setzen nochmals.
  const [admin, setAdmin] = useState(false);
  // Skalierung pro Rezept: gehört der Stand nicht zum gewählten Rezept, gilt die erste Voreinstellung.
  const [wahl, setWahl] = useState<{ rezeptId: string; wert: number | null; eingabe: string } | null>(null);
  const [details, setDetails] = useState<Geladen<Details> | null>(null);
  const [skaliert, setSkaliert] = useState<Geladen<Skaliert> | null>(null);

  useGemerkt<Rezept[]>("rezepte", (g) => setRezepte((alt) => alt ?? g));
  useEffect(() => {
    merken("rezepte", rezepteLaden()).then(setRezepte, (e: Error) => setListenFehler(fehlerText(e)));
    supabase.rpc("ist_admin").then((r) => setAdmin(r.data === true));
  }, []);

  // Patisserie ausgeblendet (Knopf in der Kopfzeile): Rezepte der Patisserie fehlen in der Liste; ein Link öffnet sie trotzdem.
  const pat = usePatisserie();
  const liste = useMemo(() => ohnePatisserie(rezepte ?? [], pat.zeigen, (r) => pat.rezept(r.id) || istDessert(r)), [rezepte, pat]);
  const rezept = useMemo(() => rezepte?.find((r) => r.slug === slug) ?? liste[0] ?? rezepte?.[0] ?? null, [rezepte, liste, slug]);
  const gefunden = useMemo(() => suchen(nachStatus(liste, statusFilter), suche, (r) => [r.name, r.kategorie]), [liste, suche, statusFilter]);
  // Backformen kommen mit den Details; bis sie geladen sind, gelten nur die Standard-Voreinstellungen.
  const backformen = useMemo(
    () => (rezept && details?.schluessel === `${rezept.id}|${rezept.geaendert_am}` ? (details.daten?.backformen ?? []) : []),
    [rezept, details],
  );
  const presets = useMemo(() => (rezept ? voreinstellungen(rezept, backformen) : []), [rezept, backformen]);
  const aktuell = wahl && rezept && wahl.rezeptId === rezept.id ? wahl : { rezeptId: rezept?.id ?? "", wert: presets[0]?.wert ?? null, eingabe: "" };
  const wert = aktuell.wert;
  // Schlüssel mit dem Stand des Rezepts: nach dem Speichern gelten alte Details und Mengen nicht mehr.
  const standSchluessel = rezept ? `${rezept.id}|${rezept.geaendert_am}` : null;
  const skalSchluessel = standSchluessel && wert !== null ? `${standSchluessel}|${wert}` : null;

  useEffect(() => {
    if (!rezept || !standSchluessel) return;
    let gilt = true;
    detailsLaden(rezept.id).then(
      (daten) => gilt && setDetails({ schluessel: standSchluessel, daten }),
      (e: Error) => gilt && setDetails({ schluessel: standSchluessel, fehler: fehlerText(e) }),
    );
    return () => {
      gilt = false;
    };
  }, [rezept, standSchluessel]);

  useEffect(() => {
    if (!rezept || wert === null || !skalSchluessel) return;
    let gilt = true;
    skalieren(rezept, wert).then(
      (daten) => gilt && setSkaliert({ schluessel: skalSchluessel, daten }),
      (e: Error) => gilt && setSkaliert({ schluessel: skalSchluessel, fehler: fehlerText(e) }),
    );
    return () => {
      gilt = false;
    };
  }, [rezept, wert, skalSchluessel]);

  // Nur was zum aktuellen Rezept und Wert gehört, wird gezeigt; alles andere gilt als «lädt».
  const d = details?.schluessel === standSchluessel ? details : null;
  const s = skaliert?.schluessel === skalSchluessel ? skaliert : null;
  const fehler = listenFehler ?? d?.fehler ?? s?.fehler ?? null;
  const laedt = (x: unknown) => (x ? null : fehler ? "Keine Daten, siehe Hinweis oben." : <Skeleton variant="zahl" />);

  // Nach der Wahl aus der Liste zum Seitenkopf springen, wenn er nicht im Bild ist (Handy: die Liste steht unter der Karte).
  const kopfRef = useRef<HTMLElement>(null);
  const gewaehlt = useRef(false);
  const zumKopf = () => {
    const kopf = kopfRef.current;
    if (kopf && (kopf.getBoundingClientRect().top < 0 || kopf.getBoundingClientRect().top > window.innerHeight)) window.scrollTo({ top: 0 });
  };
  const waehlen = (neu: string) => {
    // Dasselbe Rezept nochmals: die Adresse ändert sich nicht, also gleich springen.
    if (neu === rezept?.slug) return zumKopf();
    gewaehlt.current = true;
    router.replace(`/rezepte/?r=${encodeURIComponent(neu)}${heuteZurueck ? `&von=heute${heuteTag ? `&tag=${encodeURIComponent(heuteTag)}` : ""}` : anlaesseZurueck ? `&von=kueche&ansicht=${anlaesseZurueck}` : zurueckHref ? `&von=kueche&welle=${welleZurueck}` : ""}`);
  };
  const zumKopfRef = useRef(zumKopf);
  const rezeptId = rezept?.id;
  useEffect(() => {
    if (!gewaehlt.current || !rezeptId) return;
    gewaehlt.current = false;
    zumKopfRef.current();
  }, [rezeptId]);
  const besonderes = besonderesZeilen(rezept?.besonderes ?? null);
  const setze = (teil: Partial<{ wert: number | null; eingabe: string }>) => rezept && setWahl({ ...aktuell, ...teil, rezeptId: rezept.id });
  const gericht = rezept ? istGericht(rezept) : false;
  const eingabeWert = aktuell.eingabe ? wertAusEingabe(aktuell.eingabe, gericht) : null;
  const eingabeUngueltig = !!aktuell.eingabe && eingabeWert === null;
  const presetWert = presets.some((p) => p.wert === wert) ? String(wert) : "";

  const gruppen = d?.daten && s?.daten ? gruppenAnzeige(d.daten.gruppen, s.daten.zutaten, d.daten.schritte, s.daten.faktor?.faktor ?? null) : [];
  const ergibt = rezept && s?.daten ? ergibtText(rezept, s.daten.faktor) : null;
  const form = backformZuWert(backformen, wert);
  const slugVon = new Map((rezepte ?? []).map((r) => [r.id, r.slug]));
  // Gedruckt wird die Rezeptkarte in der gewählten Menge; «Als PDF sichern» im Druckdialog ergibt die PDF-Datei.
  const druckbereit = !!(rezept && d?.daten && s?.daten);
  const drucken = () => {
    if (!rezept) return;
    const alt = document.title;
    document.title = druckTitel(rezept, wert);
    window.addEventListener("afterprint", () => (document.title = alt), { once: true });
    window.print();
  };

  return (
    <>
      <header className="pl-head" ref={kopfRef}>
        <div>
          {heuteZurueck ? (
            <div className="pl-actions pl-print-hide">
              <Button href={heuteZurueck}>← Zurück zu Heute</Button>
            </div>
          ) : zurueckHref ? (
            <div className="pl-actions pl-print-hide">
              <Button href={zurueckHref}>← Zurück zum Küchenpass</Button>
            </div>
          ) : null}
          <div className="pl-crumb">Rezepte · {rezepte ? `${rezepte.length} Rezepte` : <Skeleton variant="zahl" />}</div>
          <h1 className={rezept ? "pl-h1 pl-h1--name" : "pl-h1"}>{rezept?.name ?? "Rezeptbibliothek"}</h1>
          {!rezept ? <Seitenzweck seite="/rezepte/" /> : null}
          {rezept?.untertitel ? <div className="pl-sub">{rezept.untertitel}</div> : null}
          {rezept ? <div className="pl-sub pl-print-only">{druckZeile(rezept, wert, heuteIso())}</div> : null}
        </div>
        {rezept ? (
          <div className="pl-actions pl-actions--unten pl-print-hide">
            {presets.length ? (
            <>
            <div>
              <div className="pl-label">{gericht ? "Portionen" : "Chargen"}</div>
              <SegmentedControl
                label={gericht ? "Portionen" : "Chargen"}
                value={presetWert}
                onChange={(v) => setze({ wert: Number(v), eingabe: "" })}
                options={presets.map((p) => ({ value: String(p.wert), label: p.label }))}
              />
            </div>
            <form
              className="pl-actions pl-actions--unten"
              onSubmit={(e) => {
                e.preventDefault();
                if (eingabeWert !== null) setze({ wert: eingabeWert });
              }}
            >
              <TextField
                id="skalierung"
                numeric
                label={gericht ? "andere Anzahl Portionen" : "andere Anzahl Chargen"}
                value={aktuell.eingabe}
                invalid={eingabeUngueltig}
                onChange={(e) => setze({ eingabe: (e as { target: HTMLInputElement }).target.value })}
                hint={eingabeUngueltig ? (gericht ? "Bitte eine ganze Zahl ab 1 eingeben." : "Bitte eine Zahl ab 0.01 eingeben, z.B. 1.5.") : undefined}
              />
              <Button type="submit" disabled={eingabeWert === null}>Skalieren</Button>
            </form>
            </>
            ) : null}
            <Button icon="print" variant="primary" onClick={drucken} disabled={!druckbereit}>Drucken / PDF</Button>
          </div>
        ) : null}
      </header>

      {fehler ? <Notice role="alert" title="Rezept nicht geladen">{fehler}</Notice> : null}
      <PatisserieHinweis anzahl={(rezepte?.length ?? 0) - liste.length} was={["Rezept", "Rezepte"]} />
      <p className="pl-small pl-print-hide" role="status">{gespeichert && rezept ? `Rezept «${rezept.name}» gespeichert.` : ""}</p>

      <div className={rezept ? "pl-row pl-row--haupt-zuerst" : "pl-row"}>
        <div className="pl-col-side pl-print-hide" id="rezept-liste">
          {pflegen ? (
            <div>
              <Button icon="plus" variant="dashed" href="/rezepte/bearbeiten/">Rezept</Button>
            </div>
          ) : null}
          {rezepte ? (
            <>
              <TextField
                id="rezept-suche"
                type="search"
                label="Rezept suchen"
                placeholder="Name oder Kategorie"
                value={suche}
                onChange={(e) => setSuche((e as { target: HTMLInputElement }).target.value)}
              />
              <Select id="rezept-status" label="Status" value={statusFilter} onChange={setStatusFilter} options={STATUS_FILTER} />
              {gefunden.length ? (
                <ItemList
                  label="Rezepte"
                  value={rezept?.slug ?? undefined}
                  onSelect={waehlen}
                  groups={(["gericht", "komponente"] as const)
                    .map((typ) => ({
                      title: typ === "gericht" ? "Gerichte" : "Komponenten",
                      items: gefunden.filter((r) => r.typ === typ).map((r) => ({ id: r.slug, label: r.name, sub: listenSub(r) })),
                    }))
                    .filter((g) => g.items.length)}
                />
              ) : (
                <EmptyState title={suche.trim() ? `Nichts gefunden für «${suche.trim()}»` : "Kein Rezept mit diesem Status"} actionLabel="Filter zurücksetzen" onAction={() => { setSuche(""); setStatusFilter(STATUS_ALLE); }} />
              )}
            </>
          ) : (
            (listenFehler ? <p className="pl-muted" role="status">Keine Daten.</p> : <Skeleton variant="zeile" label="Rezepte werden geladen" />)
          )}
        </div>

        <div className="pl-col-main">
          <a className="pl-link pl-row__zur-liste pl-print-hide" href="#rezept-liste">Anderes Rezept wählen</a>
          {rezept ? (
            <Card
              title={[gericht ? "Gericht" : "Komponente", rezept.kategorie].filter(Boolean).join(" · ")}
              actions={
                <span className="pl-actions pl-print-hide">
                  <RezeptStatus
                    key={rezept.id}
                    rezept={rezept}
                    admin={admin}
                    onGesetzt={(status, geaendert_am) => setRezepte((alle) => alle?.map((r) => (r.id === rezept.id ? { ...r, status, geaendert_am } : r)) ?? null)}
                  />
                  {pflegen ? <Button href={`/rezepte/bearbeiten/?r=${encodeURIComponent(rezept.slug)}`}>Bearbeiten</Button> : null}
                </span>
              }
            >
              <div className="pl-grid-3">
                <div>
                  <div className="pl-label">Ergibt</div>
                  <div className={ergibt?.annahme ? "pl-assumed" : undefined}>{ergibt?.text ?? laedt(ergibt)}</div>
                  <div className="pl-small">{ergibt?.sub}</div>
                  {rezept && form ? (
                    <div className="pl-small">
                      <span className={form.annahme ? "pl-assumed" : undefined}>{backformText(rezept, form)}</span>
                      {form.herleitung ? ` · ${form.herleitung}` : ""}
                    </div>
                  ) : null}
                  {!gericht && rezept.chargengroesse ? <div className="pl-small">Chargengrösse: {rezept.chargengroesse}</div> : null}
                </div>
                <div>
                  <div className="pl-label">Benötigte Zeit (Basismenge)</div>
                  <div>aktiv {d?.daten ? formatMinuten(d.daten.zeit?.aktiv_min ?? null) : laedt(null)}</div>
                  <div className="pl-small">
                    unbeaufsichtigt {d?.daten ? formatMinuten(d.daten.zeit?.unbeaufsichtigt_min ?? null) : <Skeleton variant="zahl" />}; Zeiten werden nicht skaliert
                  </div>
                </div>
                {preise ? (
                  <div>
                    <div className="pl-label">{gericht ? "Herstellkosten pro Portion" : "Herstellkosten"}</div>
                    <div className="pl-mono">[Preis]</div>
                    <div className="pl-small">Zutaten noch nicht mit dem Artikelstamm verknüpft, Lohnsätze fehlen</div>
                  </div>
                ) : null}
                <div>
                  <div className="pl-label">Geräte</div>
                  <div>{d?.daten ? geraete(d.daten.schritte).join(", ") || "[Geräte]" : laedt(null)}</div>
                </div>
                <div>
                  <div className="pl-label">Allergene</div>
                  <div>[Allergene]</div>
                  <div className="pl-small">kommen aus dem Artikelstamm, sobald verknüpft</div>
                </div>
                <div>
                  <div className="pl-label">Quelle</div>
                  <div>{rezept.quelle ?? "[Quelle]"}</div>
                </div>
              </div>
            </Card>
          ) : null}

          {rezept && gericht && s?.daten?.komponenten.length ? (
            <Card title="Komponenten" meta="Menge für die gewählten Portionen; Zeiten je Charge">
              <DataTable
                columns={[
                  {
                    key: "name",
                    label: "Komponente",
                    render: (r) => (
                      <>
                        <span className="pl-print-hide">
                          <Button ariaLabel={`Rezept ${r.name as string} öffnen`} onClick={() => waehlen(r.slug as string)}>
                            {r.name as string}
                          </Button>
                        </span>
                        <span className="pl-print-only">{r.name as string}</span>
                      </>
                    ),
                  },
                  { key: "pro", label: "Menge / Portion", numeric: true, render: (r) => formatGramm(r.menge_pro_portion_g as number) },
                  { key: "gesamt", label: "Menge gesamt", numeric: true, render: (r) => formatGramm(r.menge_g as number) },
                  {
                    key: "chargen",
                    label: "Chargen",
                    numeric: true,
                    render: (r) => (
                      <span className={r.annahme ? "pl-assumed" : undefined}>
                        {r.chargen === null ? "[Chargen]" : formatZahl(r.chargen as number, 2)}
                        {r.annahme ? <span className="pl-sr"> (Annahme)</span> : null}
                      </span>
                    ),
                  },
                  { key: "aktiv", label: "aktiv", numeric: true },
                  { key: "unbeaufsichtigt", label: "unbeaufsichtigt", numeric: true },
                  { key: "herleitung", label: "Herleitung", detail: true, render: (r) => <span className="pl-small">{r.herleitung as string}</span> },
                ]}
                rows={s.daten.komponenten.map((k) => {
                  const t = s.daten!.zeiten.get(k.komponente_id);
                  return {
                    id: k.komponente_id,
                    name: k.name,
                    slug: slugVon.get(k.komponente_id) ?? "",
                    menge_pro_portion_g: k.menge_pro_portion_g,
                    menge_g: k.menge_g,
                    chargen: k.chargen,
                    annahme: k.ergibt_annahme,
                    aktiv: formatMinuten(t?.aktiv_min ?? null),
                    unbeaufsichtigt: formatMinuten(t?.unbeaufsichtigt_min ?? null),
                    herleitung: k.herleitung + (k.ergibt_annahme ? " (Chargenmenge angenommen)" : ""),
                  };
                })}
              />
            </Card>
          ) : null}

          {rezept ? (
            <Card
              title="Zutaten und Zubereitung"
              meta={
                <>
                  Basis 100 % = {s?.daten ? basisZutat(s.daten.zutaten) : <Skeleton variant="zahl" />} · <span className="pl-assumed">gestrichelt</span> = Annahme, bitte prüfen
                </>
              }
            >
              {d?.daten && s?.daten ? (
                <RecipeGroups
                  groups={gruppen.map((g) => ({
                    id: g.id,
                    title: g.titel ?? undefined,
                    ingredients: g.zutaten.map((z) => ({ id: z.id, name: z.name, amount: z.menge, pct: z.prozent, note: z.notiz || undefined, base: z.basis, assumed: z.annahme })),
                    steps: g.schritte.map((st) => ({
                      id: st.id,
                      text: st.text,
                      assumed: st.annahme,
                      chips: st.chips.map((c, i) => (
                        <Chip key={i} kind={c.kind}>
                          {c.text}
                        </Chip>
                      )),
                    })),
                  }))}
                />
              ) : fehler ? (
                <p className="pl-muted">Keine Daten, siehe Hinweis oben.</p>
              ) : (
                <Skeleton variant="zeile" label="Rezept wird geladen" />
              )}
            </Card>
          ) : null}

          {rezept ? <PlanungKarte rezept={rezept} bearbeitenHref={`/rezepte/bearbeiten/?r=${encodeURIComponent(rezept.slug)}`} /> : null}

          {besonderes.length ? <Notice title="Besonders zu beachten" items={besonderes} /> : null}

          {d?.daten?.offen.length ? <Notice title={`Offene Punkte · ${d.daten.offen.length}`} items={d.daten.offen.map((p) => p.text)} /> : null}
        </div>
      </div>
    </>
  );
}

export default function Rezepte() {
  return (
    <Suspense>
      <Rezeptbibliothek />
    </Suspense>
  );
}
