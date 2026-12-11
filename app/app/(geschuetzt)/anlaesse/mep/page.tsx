"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button, Dialog, Notice, Select, Skeleton, StatusPill, TextField } from "@/lib/planer";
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
  MEP_KOPF, MEP_KOPF_SPALTEN, gerichtTitel, mepGerichte, mepMenge, mepRubriken, mepServices, mepStand, mepWer,
  type MepGericht, type MepKopf, type MepZeile,
} from "@/lib/mep";

type Anlass = MepKopf & { id: string; name: string; datum: string | null; ort: string | null; gaeste: number | null };
type Notiz = { notiz: string | null; kuerzel: string | null; geaendert_am: string } | null;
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
  const rubriken = useMemo(() => mepRubriken(mepGerichte(daten?.zeilen ?? [], serviceId)), [daten, serviceId]);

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

  const wahl = (v: string) => router.replace(`/anlaesse/mep/?id=${id}&service=${v}`);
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
            Mep-Liste{service ? ` · ${services.length > 1 ? `${service.name} · ` : ""}${formatDatum(service.datum ?? a?.datum ?? null)} · ${gaesteText}` : ""}
          </div>
        </div>
        <div className="pl-actions pl-print-hide">
          <Button variant="primary" onClick={() => window.print()}>Drucken (A4)</Button>
          {schreiben && daten ? <Button onClick={() => setNForm(daten.notiz?.notiz ?? "")}>Notiz zum Anlass</Button> : null}
          {planen && a ? <Button onClick={() => setKForm(Object.fromEntries(MEP_KOPF.map((k) => [k.feld, a[k.feld] ?? ""])) as KopfForm)}>Kopf bearbeiten</Button> : null}
        </div>
      </header>

      {hinweis ? <Notice role="alert" title={hinweis.titel}>{hinweis.text}</Notice> : null}
      <p className="pl-small pl-print-hide" role="status">{meldung}</p>

      {daten && a ? (
        <>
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

          {rubriken.length === 0 ? <p className="pl-muted" role="status">Für diesen Anlass sind noch keine Gerichte erfasst.</p> : null}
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
                            <tr><th>Komponente</th><th className="pl-mep-zahl">Menge</th><th>System</th><th>Regenerieren</th><th>Stand</th><th>Mep</th></tr>
                          </thead>
                          <tbody>
                            {g.komponenten.map((k) => {
                              const st = mepStand(k.stand);
                              const an = !!k.mepAm;
                              return (
                                <tr key={k.id}>
                                  <td>
                                    {k.name}
                                    {k.patisserie ? <> <StatusPill status="info">Patisserie</StatusPill></> : null}
                                  </td>
                                  <td className="pl-mep-zahl">
                                    {mepMenge(k.menge, k.einheit)}
                                    {k.herleitung ? <span className="pl-sub">{k.herleitung}</span> : null}
                                  </td>
                                  <td>{k.system.length ? k.system.join(", ") : "–"}</td>
                                  <td>{k.regeneration ?? <span className="pl-muted">[Regeneration]</span>}</td>
                                  <td><StatusPill status={st.pill}>{st.text}</StatusPill></td>
                                  <td>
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
            Menge = Menge pro Gast × Gäste des Services × Anteil des Gerichts (Herleitung unter jeder Menge). Stand aus dem Küchenpass; abgehakt wird die Produktion
            weiterhin dort. Das Häkchen «Mep» ist freiwillig und gilt nur für diesen Service. Platzhalter in eckigen Klammern sind noch nicht erfasst.
          </p>
        </>
      ) : hinweis ? (
        <p className="pl-muted" role="status">Keine Daten.</p>
      ) : (
        <Skeleton variant="zeile" label="Mep-Liste wird geladen" />
      )}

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
