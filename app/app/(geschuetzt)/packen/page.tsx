"use client";

// Packen (Freigabe Dominik 30.12.2026): Etikett der Kiste einmal scannen, Produkte antippen, «Kiste voll», «Rollwagen fertig».
// Kleine Anlässe packen direkt auf den Rollwagen, ohne Kiste und ohne Scan. Gebucht und gerechnet wird in der Datenbank.
import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button, Dialog, EmptyState, Notice, Select, Skeleton, StatusPill } from "@/lib/planer";
import { useBestaetigen } from "@/components/Bestaetigen";
import { usePatisserie } from "@/components/Patisserie";
import Kistenscan from "@/components/packen/Kistenscan";
import Packzeile from "@/components/packen/Packzeile";
import VorratDialog from "@/components/packen/VorratDialog";
import { supabase } from "@/lib/supabase";
import { fehlerText } from "@/lib/fehler";
import { formatDatum, formatZahl } from "@/lib/format";
import { signal } from "@/lib/scan-kamera";
import { gesamtgewicht, inhaltText, lagerungText, offeneGruppen, patisserieTeilen, type Antwort, type Auswahl, type Inhalt, type Lieferkiste, type Lieferposition, type Summe } from "@/lib/lieferung";

type Stand = { lieferung: Auswahl | null; positionen: Lieferposition[]; kisten: Lieferkiste[]; inhalt: Inhalt[]; summe: Summe | null };
type Gebinde = { id: string; name: string };
type Aufruf = PromiseLike<{ data: unknown; error: { message: string } | null }>;

function Lieferungen() {
  const router = useRouter();
  const [liste, setListe] = useState<Auswahl[] | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [vorrat, setVorrat] = useState(false);
  const [laeuft, setLaeuft] = useState(false);

  useEffect(() => {
    void supabase.from("lieferung_auswahl").select("*").order("datum").order("ort").limit(200).then(({ data, error }) => (error ? setFehler(fehlerText(error)) : setListe(data)), (e: Error) => setFehler(fehlerText(e)));
  }, []);

  async function oeffnen(z: Auswahl) {
    setLaeuft(true);
    if (z.lieferung_id) return router.push(`/packen/?l=${z.lieferung_id}`);
    const r = await supabase.rpc("lieferung_oeffnen", { p_services: z.service_ids ?? [] });
    setLaeuft(false);
    if (r.error) return setFehler(fehlerText(r.error));
    router.push(`/packen/?l=${r.data}`);
  }

  return (
    <>
      <header className="pl-head">
        <div>
          <h1 className="pl-h1">Packen</h1>
          <div className="pl-sub">Eine Lieferung ist alles, was am gleichen Tag an den gleichen Ort geht. In Kisten packen oder direkt auf den Rollwagen.</div>
        </div>
        <div className="pl-actions">
          <Button icon="print" onClick={() => setVorrat(true)}>Etiketten auf Vorrat</Button>
          <Button href="/packliste/">Packliste pro Service</Button>
        </div>
      </header>
      {fehler ? <Notice role="alert" title="Lieferungen nicht geladen">{fehler}</Notice> : null}
      {liste === null ? (
        fehler ? null : <Skeleton variant="zeile" label="Lieferungen werden geladen" />
      ) : liste.length ? (
        <section aria-label="Lieferungen">
          {liste.map((z) => (
            <div key={z.lieferung_id ?? z.service_ids?.join()} className="pl-list-row">
              <span className="pl-list-row__titel">
                {`${formatDatum(z.datum)} · ${z.anlaesse ?? ""}`}
                <span className="pl-pass__lager"><span>{z.ort ?? "[Ort]"}</span><span>{(z.services ?? []).join(", ")}</span></span>
              </span>
              {z.lieferung_id ? <StatusPill status="info">Angefangen</StatusPill> : null}
              <Button variant="primary" disabled={laeuft} ariaLabel={`${z.anlaesse} am ${formatDatum(z.datum)} packen`} onClick={() => void oeffnen(z)}>{z.lieferung_id ? "Weiter packen" : "Packen"}</Button>
            </div>
          ))}
        </section>
      ) : (
        <EmptyState title="Nichts zu packen" text="Hier stehen die Services bestätigter Anlässe ab heute." href="/anlaesse/" actionLabel="Zu den Anlässen" />
      )}
      <VorratDialog offen={vorrat} onZu={() => setVorrat(false)} />
    </>
  );
}

function Lieferung({ id }: { id: string }) {
  const router = useRouter();
  const [stand, setStand] = useState<Stand | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [meldung, setMeldung] = useState<Antwort | null>(null);
  const [laeuft, setLaeuft] = useState(false);
  const [zielId, setZielId] = useState<string | null>(null);
  const [kamera, setKamera] = useState(false);
  const [vorrat, setVorrat] = useState(false);
  const [worauf, setWorauf] = useState(false);
  const [gebinde, setGebinde] = useState<Gebinde[]>([]);
  const [fragen, dialog] = useBestaetigen();

  const laden = useCallback(async () => {
    const [l, p, k, i, s] = await Promise.all([
      supabase.from("lieferung_auswahl").select("*").eq("lieferung_id", id).maybeSingle(),
      supabase.rpc("lieferung_positionen", { p_lieferung: id }),
      supabase.from("lieferung_kiste").select("*").eq("lieferung_id", id).order("nummer"),
      supabase.from("lieferung_inhalt").select("*").eq("lieferung_id", id).order("name"),
      supabase.from("lieferung_summe").select("*").eq("lieferung_id", id).maybeSingle(),
    ]);
    const e = l.error ?? p.error ?? k.error ?? i.error ?? s.error;
    if (e) return setFehler(fehlerText(e));
    setFehler(null);
    setStand({ lieferung: l.data, positionen: p.data ?? [], kisten: k.data ?? [], inhalt: i.data ?? [], summe: s.data });
  }, [id]);

  useEffect(() => {
    // Laden beim Öffnen und wenn die Seite wieder sichtbar wird: ein zweites iPad kann mitgepackt haben.
    const sichtbar = () => document.visibilityState === "visible" && void laden();
    sichtbar();
    document.addEventListener("visibilitychange", sichtbar);
    void supabase.from("gebinde").select("id, name").eq("art", "ifco").eq("aktiv", true).order("name").then(({ data }) => setGebinde(data ?? []), () => {});
    return () => document.removeEventListener("visibilitychange", sichtbar);
  }, [laden]);

  const ziel = stand?.kisten.find((k) => k.kiste_id === zielId && k.zustand === "offen" && !k.fertig_am && (k.traeger || !k.voll_am)) ?? null;
  const { komponente: istPatKomponente, produkt: istPatProdukt } = usePatisserie();
  // Die Patisserie packt selbständig (Dominik 31.12.2026): eigener Abschnitt mit eigenem Stand, auf dieser Seite immer sichtbar.
  const [kueche, patisserie] = patisserieTeilen(stand?.positionen ?? [], (p) => istPatKomponente(p.komponente_id) || istPatProdukt(p.produkt_id));
  const lagerungZiel = ziel?.traeger ? null : ziel?.lagerung;
  const gruppen = offeneGruppen(kueche, lagerungZiel);
  const patOffen = offeneGruppen(patisserie, lagerungZiel).flatMap((g) => g.zeilen);
  const zaehlt = kueche.filter((p) => p.zaehlt);
  const fertig = zaehlt.filter((p) => p.erledigt);
  const traeger = (stand?.kisten ?? []).filter((k) => k.traeger);
  const offeneKisten = (stand?.kisten ?? []).filter((k) => !k.traeger && !k.voll_am && k.zustand === "offen" && k.kiste_id !== ziel?.kiste_id);
  const ohneTraeger = (stand?.kisten ?? []).filter((k) => !k.traeger && k.voll_am && !k.auf_traeger_id);
  const auf = ziel?.auf_traeger_id ? traeger.find((t) => t.kiste_id === ziel.auf_traeger_id) : null;
  const offen = (t: Lieferkiste) => t.zustand === "offen" && !t.fertig_am;

  async function tun(aufruf: Aufruf): Promise<Antwort | null> {
    setLaeuft(true);
    try {
      const r = await aufruf;
      const a: Antwort = r.error ? { ergebnis: "fehler", farbe: "rot", meldung: `Nicht gebucht: ${fehlerText(r.error)}` } : (r.data as Antwort);
      setMeldung(a);
      if (a.farbe) signal(a.farbe);
      await laden();
      return r.error ? null : a;
    } catch (e) {
      setMeldung({ ergebnis: "fehler", farbe: "rot", meldung: `Nicht gebucht: ${fehlerText(e as Error)}` });
      return null;
    } finally {
      setLaeuft(false);
    }
  }

  async function scannen(code: string) {
    const a = await tun(supabase.rpc("lieferung_kiste_scannen", { p_lieferung: id, p_code: code }));
    if (a?.kiste_id) setZielId(a.kiste_id);
  }
  async function neuerTraeger(art: "palette" | "rollwagen", direkt: boolean) {
    setWorauf(false);
    const a = await tun(supabase.rpc("lieferung_traeger_neu", { p_lieferung: id, p_art: art }));
    if (direkt && a?.kiste_id) setZielId(a.kiste_id);
  }
  /** dazu = zusätzlich zum Inhalt der Kiste; null = was noch fehlt. */
  function packen(p: Lieferposition, dazu: number | null) {
    if (!ziel?.kiste_id) return;
    const drin = stand?.inhalt.find((i) => i.kiste_id === ziel.kiste_id && i.position === p.position_id);
    const wert = dazu === null ? {} : p.art === "beutel" ? { p_anzahl: (drin?.beutel ?? 0) + dazu } : { p_menge: (drin?.menge ?? 0) + dazu };
    void tun(supabase.rpc("lieferung_packen", { p_kiste: ziel.kiste_id, p_position: p.position_id, ...wert }));
  }
  const herausnehmen = (i: Inhalt) => void tun(supabase.rpc("lieferung_packen", { p_kiste: i.kiste_id!, p_position: i.position!, ...(i.art === "beutel" ? { p_anzahl: 0 } : { p_menge: 0 }) }));
  const allesPacken = (nurPatisserie: boolean) => tun(supabase.rpc("lieferung_alles_packen", { p_kiste: ziel!.kiste_id!, p_patisserie: nurPatisserie }));
  async function voll() {
    const a = await tun(supabase.rpc("lieferung_kiste_voll", { p_kiste: ziel!.kiste_id! }));
    if (!a || a.farbe === "rot") return;
    setZielId(null);
    if (a.ergebnis === "traeger_fehlt") setWorauf(true);
  }
  async function traegerFertig(t: Lieferkiste) {
    const a = await tun(supabase.rpc("lieferung_traeger_fertig", { p_traeger: t.kiste_id! }));
    if (a?.farbe !== "rot" && a) router.push(`/packen/packliste/?t=${t.kiste_id}`);
  }
  const leeren = (k: Lieferkiste) =>
    fragen({
      titel: `${k.titel} leeren?`,
      text: k.traeger ? "Lose Ware geht zurück ins Lager, die Kisten bleiben gepackt." : "Die Beutel gehen zurück ins Lager, das Etikett ist wieder frei.",
      bestaetigen: "Leeren",
      aktion: async () => {
        const r = await supabase.rpc("kiste_aufloesen", { p_kiste: k.code! });
        setMeldung(r.error ? { ergebnis: "fehler", farbe: "rot", meldung: fehlerText(r.error) } : { ergebnis: "ok", farbe: "gruen", meldung: `${k.titel} ist leer.` });
        setZielId(null);
        await laden();
      },
    });

  if (!stand) return fehler ? <Notice role="alert" title="Lieferung nicht geladen">{fehler}</Notice> : <Skeleton variant="karte" label="Lieferung wird geladen" />;
  if (!stand.lieferung) return <EmptyState title="Lieferung nicht gefunden" href="/packen/" actionLabel="Zu den Lieferungen" />;

  const inhaltZiel = stand.inhalt.filter((i) => i.kiste_id === ziel?.kiste_id);
  const zielText = ziel ? (ziel.traeger ? `Auf ${ziel.titel}` : `In ${ziel.titel}`) : null;
  const zeile = (p: Lieferposition, ort = false) => <Packzeile key={`${p.position_id}-${p.ist}`} p={p} ort={ort} ziel={zielText} gesperrt={laeuft} onPacken={(n) => packen(p, n)} />;
  const gepackt = (liste: Lieferposition[]) => {
    const z = [...liste.filter((p) => p.zaehlt && p.erledigt), ...liste.filter((p) => !p.zaehlt)];
    return z.length ? <details className="pl-stand"><summary>{`Gepackt (${formatZahl(z.length)})`}</summary>{z.map((p) => zeile(p))}</details> : null;
  };
  return (
    <>
      <header className="pl-head">
        <div>
          <div className="pl-crumb"><a href="/packen/">Packen</a></div>
          <h1 className="pl-h1 pl-h1--name">{stand.lieferung.anlaesse}</h1>
          <div className="pl-sub">{[formatDatum(stand.lieferung.datum), stand.lieferung.ort ?? "[Ort]", (stand.lieferung.services ?? []).join(", ")].join(" · ")}</div>
        </div>
        <div className="pl-actions">
          <Button onClick={() => setVorrat(true)}>Etiketten auf Vorrat</Button>
          <Button href={`/packen/packliste/?l=${id}`}>Packliste</Button>
        </div>
      </header>
      {fehler ? <Notice role="alert" title="Stand nicht aktuell">{fehler}</Notice> : null}

      <div className="pl-packen">
        <div className="pl-packen__ziel">
          {ziel ? (
            <>
              <section className="pl-packziel" aria-label="Du packst jetzt in">
                <span className="pl-packziel__klein">{ziel.traeger ? "Du packst jetzt direkt auf" : "Du packst jetzt in"}</span>
                <span className="pl-packziel__titel">{[ziel.titel, ziel.traeger ? "" : lagerungText(ziel.lagerung)].filter(Boolean).join(" · ")}</span>
                <span className="pl-packziel__klein">{[auf ? `auf ${auf.titel}` : "", ziel.traeger && ziel.kisten ? `${formatZahl(ziel.kisten)} Kisten darauf` : ""].filter(Boolean).join(" · ")}</span>
                {inhaltZiel.map((i) => (
                  <div key={i.position} className="pl-packziel__zeile">
                    <span>{i.name}<br /><span className="pl-packziel__klein">{inhaltText(i)}</span></span>
                    <button type="button" className="pl-packziel__weg" disabled={laeuft} aria-label={`${i.name} herausnehmen`} onClick={() => herausnehmen(i)}>Heraus</button>
                  </div>
                ))}
                <div className="pl-packziel__zeile pl-packziel__zeile--summe" title={ziel.herleitung ?? undefined}><span>{ziel.traeger ? "Gesamtgewicht" : "Gewicht mit Kiste"}</span><span>{gesamtgewicht(ziel)}</span></div>
              </section>
              {ziel.traeger ? (
                <>
                  <Button variant={gruppen.length ? "primary" : "secondary"} disabled={laeuft || !gruppen.length} onClick={() => void allesPacken(false)}>{`${patisserie.length ? "Küche: alles" : "Alles"} auf den ${ziel.titel}`}</Button>
                  <Button variant={gruppen.length ? "secondary" : "primary"} disabled={laeuft || (!inhaltZiel.length && !ziel.kisten)} onClick={() => void traegerFertig(ziel)}>{`${ziel.titel} fertig`}</Button>
                  <Button disabled={laeuft} onClick={() => setZielId(null)}>In Kisten packen</Button>
                </>
              ) : (
                <>
                  <Button variant="primary" disabled={laeuft} onClick={() => void voll()}>{inhaltZiel.length ? "Kiste voll" : "Kiste doch nicht"}</Button>
                  <Select id="packen-kistentyp" label="Kistentyp (für das Gewicht)" value={ziel.gebinde_id ?? ""} options={[...(gebinde.some((g) => g.id === ziel.gebinde_id) ? [] : [{ value: ziel.gebinde_id ?? "", label: ziel.gebinde ?? "[Kistentyp]" }]), ...gebinde.map((g) => ({ value: g.id, label: g.name }))]}
                    onChange={(v) => void supabase.rpc("lieferung_kiste_gebinde", { p_kiste: ziel.kiste_id!, p_gebinde: v }).then((r) => (r.error ? setMeldung({ ergebnis: "fehler", farbe: "rot", meldung: fehlerText(r.error) }) : void laden()))} />
                </>
              )}
              {inhaltZiel.length ? <Button disabled={laeuft} onClick={() => leeren(ziel)}>Leeren</Button> : null}
            </>
          ) : (
            <>
              <h2 className="pl-section-title">Kiste scannen oder direkt auf den Rollwagen</h2>
              <Kistenscan an={kamera} onAn={setKamera} gesperrt={laeuft} onCode={(c) => void scannen(c)} />
              {offeneKisten.map((k) => <Button key={k.kiste_id} disabled={laeuft} onClick={() => setZielId(k.kiste_id)}>{`${k.titel} weiter füllen`}</Button>)}
              {traeger.filter((t) => offen(t) && t.art === "rollwagen").map((t) => <Button key={t.kiste_id} disabled={laeuft} onClick={() => setZielId(t.kiste_id)}>{`Direkt auf ${t.titel}`}</Button>)}
              {traeger.some((t) => offen(t) && t.art === "rollwagen") ? null : <Button disabled={laeuft} onClick={() => void neuerTraeger("rollwagen", true)}>Direkt auf Rollwagen</Button>}
            </>
          )}
          {!meldung ? null : meldung.farbe === "gruen" ? <p className="pl-small" role="status">{meldung.meldung}</p> : <Notice role={meldung.farbe === "rot" ? "alert" : "status"} title={meldung.farbe === "rot" ? "Nicht gebucht" : "Hinweis"}>{meldung.meldung}</Notice>}

          <section className="pl-stack" aria-label="Paletten und Rollwagen">
            <h2 className="pl-section-title">Paletten und Rollwagen</h2>
            {traeger.map((t) => (
              <div key={t.kiste_id} className="pl-list-row">
                <span className="pl-list-row__titel">{t.titel}<span className="pl-pass__lager"><span title={t.herleitung ?? undefined}>{[t.kisten ? `${formatZahl(t.kisten)} Kisten` : "", t.positionen ? `${formatZahl(t.positionen)} lose` : "", gesamtgewicht(t)].filter(Boolean).join(" · ")}</span></span></span>
                {offen(t) ? (
                  t.kiste_id === ziel?.kiste_id ? null : t.kisten || t.positionen ? <Button disabled={laeuft} ariaLabel={`${t.titel} fertig`} onClick={() => void traegerFertig(t)}>Fertig</Button> : <Button disabled={laeuft} ariaLabel={`${t.titel} löschen`} onClick={() => leeren(t)}>Löschen</Button>
                ) : (
                  <>
                    <Button href={`/packen/packliste/?t=${t.kiste_id}`} ariaLabel={`Packliste ${t.titel}`}>Packliste</Button>
                    {t.zustand === "offen" ? <Button disabled={laeuft} ariaLabel={`${t.titel} wieder öffnen`} onClick={() => void tun(supabase.rpc("lieferung_traeger_oeffnen", { p_traeger: t.kiste_id! }))}>Öffnen</Button> : <StatusPill status="ok">Angekommen</StatusPill>}
                  </>
                )}
              </div>
            ))}
            {ohneTraeger.length ? <p className="pl-small">{`Noch auf keinem Ladungsträger: ${ohneTraeger.map((k) => k.titel).join(", ")}. Die nächste Palette oder der nächste Rollwagen nimmt sie mit.`}</p> : null}
            {stand.summe ? <p className="pl-lead">{`Total ${gesamtgewicht(stand.summe)}`}</p> : null}
            <div className="pl-actions">
              <Button icon="plus" disabled={laeuft} onClick={() => void neuerTraeger("palette", false)}>Palette</Button>
              <Button icon="plus" disabled={laeuft} onClick={() => void neuerTraeger("rollwagen", false)}>Rollwagen</Button>
            </div>
          </section>
        </div>

        <div>
          <p className="pl-lead" role="status">{`${patisserie.length ? "Küche: " : ""}${formatZahl(fertig.length)} von ${formatZahl(zaehlt.length)} Produkten gepackt`}</p>
          {patisserie.length ? <Button href="#patisserie">Zu Patisserie und Desserts</Button> : null}
          {!zaehlt.length && !patisserie.length ? <EmptyState title="Kein Bedarf" text="Für diese Lieferung sind keine Mengen gerechnet: Gästezahl und Menü beim Anlass prüfen." /> : null}
          {gruppen.map((g) => (
            <section key={g.name} aria-label={g.name}>
              <h2 className="pl-mep-rubrik">{g.name}</h2>
              {g.zeilen.map((p) => zeile(p))}
            </section>
          ))}
          {gepackt(kueche)}
          {patisserie.length ? (
            <section id="patisserie" aria-label="Patisserie und Desserts">
              <h2 className="pl-mep-rubrik">Patisserie und Desserts<span className="pl-section-title__zahl">{`${formatZahl(patisserie.filter((p) => p.zaehlt && p.erledigt).length)} von ${formatZahl(patisserie.filter((p) => p.zaehlt).length)} gepackt`}</span></h2>
              {ziel?.traeger ? <Button disabled={laeuft || !patOffen.length} onClick={() => void allesPacken(true)}>{`Patisserie: alles auf den ${ziel.titel}`}</Button> : null}
              {patOffen.map((p) => zeile(p, true))}
              {gepackt(patisserie)}
            </section>
          ) : null}
        </div>
      </div>

      <Dialog open={worauf} title="Worauf kommt die Kiste?" onClose={() => setWorauf(false)} actions={<Button onClick={() => setWorauf(false)}>Später</Button>}>
        <div className="pl-actions">
          <Button variant="primary" onClick={() => void neuerTraeger("palette", false)}>Neue Palette</Button>
          <Button variant="primary" onClick={() => void neuerTraeger("rollwagen", false)}>Neuer Rollwagen</Button>
        </div>
      </Dialog>
      <VorratDialog offen={vorrat} onZu={() => setVorrat(false)} />
      {dialog}
    </>
  );
}

function Seite() {
  const id = useSearchParams().get("l");
  return id ? <Lieferung key={id} id={id} /> : <Lieferungen />;
}

export default function Packen() {
  return (
    <Suspense fallback={<Skeleton variant="karte" label="Packen wird geladen" />}>
      <Seite />
    </Suspense>
  );
}
