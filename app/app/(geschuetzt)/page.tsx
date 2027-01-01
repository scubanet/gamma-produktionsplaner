"use client";

import { useEffect, useState } from "react";
import { Notice, StatusPill, Skeleton } from "@/lib/planer";
import { merken, useGemerkt } from "@/lib/zwischenspeicher";
import { supabase } from "@/lib/supabase";
import { offenTon } from "@/lib/farbe";
import { formatZahl, formatZeitraum } from "@/lib/format";
import { dieseWoche, kleinanlaesseKommend, naechsterAnlass, rezepteStand, summe, wannText, wellenName, type LeitAnlass } from "@/lib/leitstand";
import { fehlerText } from "@/lib/fehler";
import { statusLabel } from "@/lib/anlass";
import { useStufe } from "@/components/Anmeldung";
import { darf, sichtbar } from "@/lib/stufe";
import { balkenBreite, teilHref, type TeilStand } from "@/lib/teilproduktion";
import { DruckZustand } from "@/components/DruckZustand";
import { Seitenzweck } from "@/components/Seitenzweck";
import { PatisserieHinweis, usePatisserie } from "@/components/Patisserie";
import { ausgeblendet, ohnePatisserie } from "@/lib/patisserie";
import { alleSeiten } from "@/lib/seiten";

type Anlass = LeitAnlass & { status: string; produktion: string; saison: { name: string } | null };
type Welle = { saison_id: string | null; welle_nr: number | null; aufgaben: number | null; erledigt: number | null; aufgaben_kueche: number | null; erledigt_kueche: number | null };
type Rezepte = { saison_id: string | null; rezepte: number | null; freigegeben: number | null; rezepte_kueche: number | null; freigegeben_kueche: number | null };
type Daten = { ok: number; offen: number; zukauf: number; patisserie: number; hinweise: (string | null)[]; anlaesse: Anlass[]; wellen: Welle[]; rezepte: Rezepte[] };
/** Zusätze, die einzeln geladen werden: scheitert einer, bleibt der Leitstand stehen und zeigt dort einen Platzhalter. */
type Zusatz = {
  services: Map<string, number> | null;
  linien: Map<string, number> | null;
  zutaten: { saison_id: string | null; zutaten: number | null; verknuepft: number | null }[] | null;
  /** Zeilen mit Teilmengen, noch nicht abgehakt (View teilproduktion_stand). */
  teile: TeilStand[] | null;
};

const zaehlenNach = (zeilen: { anlass_id: string }[]) => {
  const m = new Map<string, number>();
  for (const z of zeilen) m.set(z.anlass_id, (m.get(z.anlass_id) ?? 0) + 1);
  return m;
};

async function zusatzLaden(): Promise<Zusatz> {
  const [s, l, z, t] = await Promise.all([
    supabase.from("service").select("anlass_id"),
    supabase.from("menuelinie").select("anlass_id"),
    supabase.from("einkauf_zutaten_stand").select("saison_id, zutaten, verknuepft"),
    supabase.from("teilproduktion_stand").select("*").eq("erledigt", false).order("erster_tag"),
  ]);
  return {
    services: s.error ? null : zaehlenNach(s.data ?? []),
    linien: l.error ? null : zaehlenNach(l.data ?? []),
    zutaten: z.error ? null : z.data ?? [],
    teile: t.error ? null : t.data ?? [],
  };
}

/** Zuteilung ohne Patisserie, wenn sie ausgeblendet ist; Wellen und Rezepte kommen mit beiden Zahlen. */
async function laden(mitPatisserie: boolean): Promise<Daten> {
  const zaehlen = (status: string) => {
    const q = supabase.from("komponente_zuteilung").select("id", { count: "exact", head: true }).eq("status", status);
    return mitPatisserie ? q : q.or("posten.is.null,posten.neq.Patisserie");
  };
  const [ok, offen, zukauf, patisserie, hinweise, anlaesse, wellen, rezepte] = await Promise.all([
    zaehlen("ok"),
    zaehlen("offen"),
    zaehlen("Zukauf"),
    supabase.from("komponente_zuteilung").select("id", { count: "exact", head: true }).eq("posten", "Patisserie"),
    alleSeiten<{ komponente_id: string | null }>((von, bis) => supabase.from("komponente_pruefhinweis").select("komponente_id").order("komponente_id").order("code").range(von, bis)),
    supabase.from("anlass").select("id, name, datum, datum_bis, saison_id, status, produktion, saison(name)").order("datum"),
    supabase.from("leitstand_wellen").select("*").order("welle_nr"),
    supabase.from("leitstand_rezepte").select("*"),
  ]);
  for (const r of [ok, offen, zukauf, patisserie, anlaesse, wellen, rezepte]) if (r.error) throw r.error;
  return {
    ok: ok.count ?? 0,
    offen: offen.count ?? 0,
    zukauf: zukauf.count ?? 0,
    patisserie: patisserie.count ?? 0,
    hinweise: hinweise.map((h) => h.komponente_id),
    anlaesse: (anlaesse.data ?? []) as unknown as Anlass[],
    wellen: wellen.data ?? [],
    rezepte: rezepte.data ?? [],
  };
}

const zeitraum = (a: LeitAnlass) => formatZeitraum(a.datum, a.datum_bis);

export default function Leitstand() {
  const stufe = useStufe();
  const pat = usePatisserie();
  const [d, setD] = useState<Daten | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [zusatz, setZusatz] = useState<Zusatz | null>(null);

  const merkname = `leitstand|${pat.zeigen}`;
  useGemerkt<Daten>(merkname, (g) => setD((alt) => alt ?? g));
  useGemerkt<Zusatz>("leitstand.zusatz", (g) => setZusatz((alt) => alt ?? g));
  useEffect(() => {
    let ab = false;
    merken(merkname, laden(pat.zeigen)).then(
      (x) => {
        if (!ab) setD(x);
      },
      (e: Error) => {
        if (!ab) setFehler(fehlerText(e));
      },
    );
    return () => {
      ab = true;
    };
  }, [pat.zeigen, merkname]);
  useEffect(() => {
    merken("leitstand.zusatz", zusatzLaden()).then(setZusatz, () => setZusatz({ services: null, linien: null, zutaten: null, teile: null }));
  }, []);

  // Offerten gehören zum Verkauf: Stufen ohne die Seite Offerten sehen sie auch hier nicht.
  const anlaesse = d ? (sichtbar(stufe, "/offerten") ? d.anlaesse : d.anlaesse.filter((a) => a.status !== "offerte")) : [];
  const naechster = d ? naechsterAnlass(anlaesse) : null;
  // Kleinanlässe haben keine Saison: Wellen, Rezepte und Liste zeigen die Saison des nächsten Anlasses mit Saison.
  const naechsterSaison = d ? naechsterAnlass(anlaesse.filter((a) => a.saison_id !== null)) : null;
  const saisonId = naechsterSaison?.saison_id ?? null;
  const wellen = (d ? d.wellen.filter((w) => saisonId !== null && w.saison_id === saisonId) : [])
    .map((w) => (pat.zeigen ? w : { ...w, aufgaben: w.aufgaben_kueche, erledigt: w.erledigt_kueche }))
    .filter((w) => (w.aufgaben ?? 0) > 0);
  const stand = summe(wellen);
  const rez = rezepteStand((d?.rezepte ?? []).map((r) => (pat.zeigen ? r : { ...r, rezepte: r.rezepte_kueche, freigegeben: r.freigegeben_kueche })), saisonId);
  const saisonAnlaesse = d ? anlaesse.filter((a) => (saisonId ? a.saison_id === saisonId : true)) : [];
  // Teilweise produziert: Zeilen der Saison des nächsten Anlasses und der Kleinanlässe.
  const teile = ohnePatisserie((zusatz?.teile ?? []).filter((t) => t.anlass_id !== null || t.saison_id === saisonId), pat.zeigen, (t) => pat.komponente(t.komponente_id));
  const hinweise = d ? d.hinweise.length - ausgeblendet(d.hinweise, pat.zeigen, pat.komponente) : undefined;
  const kleinanlaesse = d ? kleinanlaesseKommend(anlaesse) : [];
  const woche = d ? dieseWoche(anlaesse) : [];
  const zahl = (n: number | undefined) => (d ? formatZahl(n ?? 0) : fehler ? "–" : <Skeleton variant="zahl" />);
  const zuteilung = d ? d.ok + d.offen + d.zukauf : 0;
  const zutatenStand = zusatz?.zutaten?.find((z) => z.saison_id === saisonId) ?? null;
  const zutatenOffen = zutatenStand && zutatenStand.zutaten !== null && zutatenStand.verknuepft !== null ? zutatenStand.zutaten - zutatenStand.verknuepft : null;
  /** «11 Services · 6 Menülinien»; ohne Services oder Menülinien der Platzhalter, damit man sieht, was am Anlass fehlt. */
  const anlassStand = (id: string) => {
    if (!zusatz) return null;
    const s = zusatz.services?.get(id) ?? 0;
    const l = zusatz.linien?.get(id) ?? 0;
    const teil = (n: number, eins: string, viele: string, leer: string, da: boolean) => (!da ? leer : n ? `${formatZahl(n)} ${n === 1 ? eins : viele}` : leer);
    return `${teil(s, "Service", "Services", "[Services]", !!zusatz.services)} · ${teil(l, "Menülinie", "Menülinien", "[Menülinien]", !!zusatz.linien)}`;
  };

  const aufgaben = [
    { ton: offenTon(d?.offen), zahl: zahl(d?.offen), titel: "Komponenten ohne Systemzuteilung", text: "Ohne Zuteilung keine Haltbarkeit, keine Welle, kein Startdatum", href: "/systemzuteilung/?status=offen", ziel: darf(stufe, "planen") ? "Zuteilen" : "Ansehen", herleitung: "Komponenten mit Status offen" },
    { ton: offenTon(hinweise), zahl: zahl(hinweise), titel: "Prüfhinweise", text: "Plausibilitätsregeln rot oder gelb, sperren nichts", href: "/systemzuteilung/?hinweis=mit", ziel: "Prüfen", herleitung: "Alle Prüfhinweise der Systemzuteilung" },
    { ton: d && stand.aufgaben ? offenTon(stand.aufgaben - stand.erledigt) : undefined, zahl: d ? `${formatZahl(stand.erledigt)} / ${formatZahl(stand.aufgaben)}` : zahl(undefined), titel: "Aufgaben in der Checkliste erledigt", text: "Eine Aufgabe pro Komponente und Welle", href: "/produktion/", ziel: "Produktion", herleitung: "Checkliste der Saison des nächsten Anlasses" },
    { ton: d && rez.rezepte ? offenTon(rez.rezepte - rez.freigegeben) : undefined, zahl: d ? `${formatZahl(rez.freigegeben)} / ${formatZahl(rez.rezepte)}` : zahl(undefined), titel: "Rezepte der Saison freigegeben", text: "Werte aus nicht freigegebenen Rezepten sind gestrichelt wie Annahmen", href: "/rezepte/?status=offen", ziel: "Rezepte", herleitung: "Rezepte der Komponenten im Bedarf der Saison des nächsten Anlasses" },
    {
      ton: offenTon(zutatenOffen),
      zahl: zusatz && (d || fehler) ? (zutatenOffen === null ? "–" : formatZahl(zutatenOffen)) : <Skeleton variant="zahl" />,
      titel: "Zutaten ohne Artikel",
      text: `Ohne Artikel keine Menge im Einkauf und keine Warenkosten aus dem Rezept${pat.zeigen ? "" : " (mit Patisserie gezählt)"}`,
      href: saisonId ? `/einkauf/zutaten/?saison=${saisonId}` : "/einkauf/zutaten/",
      ziel: "Zuordnen",
      herleitung: "Zutaten in den Rezepten der Saison minus verknüpfte (ohne Unterrezepte)",
    },
    { ton: d ? ("info" as const) : undefined, zahl: zahl(d?.zukauf), titel: "Komponenten im Zukauf", text: "CF-Stufe 4 oder 5, gehen in den Einkauf", href: "/einkauf/", ziel: "Einkauf", herleitung: "Komponenten mit Status Zukauf" },
  ].filter((a) => sichtbar(stufe, a.href.split("?")[0]));

  return (
    <>
      <header className="pl-head">
        <div>
          <div className="pl-crumb">GAMMA Catering{naechsterSaison?.saison ? ` · ${naechsterSaison.saison.name}` : ""}</div>
          <h1 className="pl-h1">Leitstand</h1>
          <Seitenzweck seite="/" />
        </div>
        {d ? (
          <div>
            <div className="pl-crumb">Nächster Anlass</div>
            <div className="pl-lead">{naechster ? `${naechster.name} · ${wannText(naechster)}` : "kein kommender Anlass erfasst"}</div>
          </div>
        ) : null}
      </header>

      {fehler ? <Notice role="alert" title="Daten nicht geladen">{fehler}</Notice> : null}
      <DruckZustand />
      <PatisserieHinweis anzahl={pat.zeigen ? 0 : d?.patisserie ?? 0} was={["Komponente", "Komponenten"]} />

      <div className="pl-row">
        <div className="pl-col-main">
          {/* Was in den nächsten 7 Tagen ansteht (Durchsicht 04.12.2026, U8). */}
          <section>
            <h2 className="pl-section-title">Diese Woche</h2>
            {woche.length ? (
              woche.map((a) => (
                <a key={a.id} className="pl-list-row" href={a.produktion === "anlass" ? `/kueche/?ansicht=anlaesse&anlass=${a.id}` : `/anlaesse/bearbeiten/?id=${a.id}`}>
                  <span className="pl-list-row__titel">
                    {a.name}
                    <br />
                    <span className="pl-small">{statusLabel(a.status)} · {wannText(a)}{a.produktion === "anlass" ? " · Kleinanlass" : ""}</span>
                  </span>
                  <span className="pl-mono">{zeitraum(a)}</span>
                </a>
              ))
            ) : (
              (d || fehler ? <p className="pl-muted" role="status">{d ? "Keine Anlässe in den nächsten 7 Tagen." : "Keine Daten."}</p> : <Skeleton variant="zeile" rows={2} />)
            )}
            <p className="pl-small"><a href="/heute/">Tagesliste «Heute»</a> zeigt, was in der Küche heute zu tun ist.</p>
          </section>

          <section>
            <h2 className="pl-section-title">Zu erledigen</h2>
            {aufgaben.map((a) => (
              <a key={a.titel} className={a.ton ? `pl-todo pl-todo--${a.ton}` : "pl-todo"} href={a.href}>
                <span className="pl-todo__zahl" title={`Herleitung: ${a.herleitung}`}>{a.zahl}</span>
                <span className="pl-todo__text">
                  <span className="pl-todo__titel">{a.titel}</span>
                  <span className="pl-small">{a.text}</span>
                </span>
                <span className="pl-todo__ziel">{a.ziel} →</span>
              </a>
            ))}
          </section>

          <section>
            <h2 className="pl-section-title">Produktionswellen{naechsterSaison?.saison ? ` ${naechsterSaison.saison.name}` : ""}</h2>
            {wellen.length ? (
              wellen.map((w) => (
                <div key={w.welle_nr} className="pl-list-row">
                  <span className="pl-list-row__titel">{wellenName(w.welle_nr ?? 0)}</span>
                  <span
                    className="pl-progress"
                    role="progressbar"
                    aria-label={`${wellenName(w.welle_nr ?? 0)} erledigt`}
                    aria-valuemin={0}
                    aria-valuemax={w.aufgaben ?? 0}
                    aria-valuenow={w.erledigt ?? 0}
                  >
                    <span className="pl-progress__bar" style={{ width: `${w.aufgaben ? ((w.erledigt ?? 0) / w.aufgaben) * 100 : 0}%` }} />
                  </span>
                  <span className="pl-mono">{formatZahl(w.erledigt ?? 0)} / {formatZahl(w.aufgaben ?? 0)}</span>
                </div>
              ))
            ) : (
              (d || fehler ? <p className="pl-muted" role="status">{d ? "Noch keine Checkliste für diese Saison." : "Keine Daten."}</p> : <Skeleton variant="zeile" rows={3} label="Leitstand wird geladen" />)
            )}
            <p className="pl-small">«Ohne Welle» sind Komponenten im Zukauf, ohne Zuteilung oder nur vor Ort.</p>
          </section>

          {teile.length ? (
            <section>
              <h2 className="pl-section-title">Teilweise produziert</h2>
              {teile.map((t) => (
                <a key={`${t.saison_id ?? t.anlass_id}|${t.welle_nr ?? ""}|${t.komponente_id}|${t.einheit}`} className="pl-list-row" href={teilHref(t)} title={t.herleitung ?? undefined}>
                  <span className="pl-list-row__titel">
                    {t.komponente}
                    <br />
                    <span className="pl-small">{t.herkunft} · {t.stand_text}</span>
                  </span>
                  <span className="pl-progress" role="progressbar" aria-label={`${t.komponente} produziert`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={balkenBreite(t)}>
                    <span className="pl-progress__bar" style={{ width: `${balkenBreite(t)}%` }} />
                  </span>
                  <span className="pl-mono">{t.prozent === null ? "[%]" : `${t.prozent} %`}</span>
                </a>
              ))}
              <p className="pl-small">Komponenten mit erfassten Teilmengen, deren Zeile im Küchenpass noch offen ist. Antippen öffnet den Küchenpass.</p>
            </section>
          ) : null}
        </div>

        <aside className="pl-col-side">
          <section>
            <h2 className="pl-section-title">Anlässe der Saison</h2>
            {saisonAnlaesse.length ? (
              saisonAnlaesse.map((a) => (
                <a key={a.id} className="pl-list-row" href={`/anlaesse/bearbeiten/?id=${a.id}`} aria-current={a.id === naechster?.id ? "true" : undefined}>
                  <span className="pl-list-row__titel">
                    {a.name}
                    <br />
                    <span className="pl-small">{anlassStand(a.id) ?? <Skeleton variant="zahl" />}</span>
                  </span>
                  <span className="pl-mono">{zeitraum(a)}</span>
                </a>
              ))
            ) : (
              (d || fehler ? <p className="pl-muted" role="status">{d ? "Noch keine Anlässe erfasst." : "Keine Daten."}</p> : <Skeleton variant="zeile" rows={4} />)
            )}
          </section>

          <section>
            <h2 className="pl-section-title">Kleinanlässe</h2>
            {kleinanlaesse.length ? (
              kleinanlaesse.map((a) => (
                <a key={a.id} className="pl-list-row" href={`/kueche/?ansicht=anlaesse&anlass=${a.id}`} aria-current={a.id === naechster?.id ? "true" : undefined}>
                  <span className="pl-list-row__titel">
                    {a.name}
                    <br />
                    <span className="pl-small">{a.status === "bestaetigt" ? `Küchenpass · ${wannText(a)}` : `${statusLabel(a.status)} · erscheint im Küchenpass, sobald bestätigt`}</span>
                  </span>
                  <span className="pl-mono">{zeitraum(a)}</span>
                </a>
              ))
            ) : (
              (d || fehler ? <p className="pl-muted" role="status">{d ? "Keine kommenden Kleinanlässe." : "Keine Daten."}</p> : <Skeleton variant="zeile" rows={2} />)
            )}
            <p className="pl-small">Produktion pro Anlass, nicht in den Wellen der Saison. Antippen öffnet den Küchenpass dieses Anlasses.</p>
          </section>

          <section>
            <h2 className="pl-section-title">Zuteilung der Komponenten</h2>
            {d && zuteilung ? (
              <>
                <div className="pl-anteil" role="img" aria-label={`${d.ok} ok, ${d.offen} offen, ${d.zukauf} Zukauf`}>
                  <span className="pl-anteil__teil pl-pill--ok" style={{ flexGrow: d.ok }} />
                  <span className="pl-anteil__teil pl-pill--warn" style={{ flexGrow: d.offen }} />
                  <span className="pl-anteil__teil pl-pill--info" style={{ flexGrow: d.zukauf }} />
                </div>
                <div className="pl-actions">
                  <span><StatusPill status="ok">ok</StatusPill> <span className="pl-mono">{formatZahl(d.ok)}</span></span>
                  <span><StatusPill status="warn">offen</StatusPill> <span className="pl-mono">{formatZahl(d.offen)}</span></span>
                  <span><StatusPill status="info">Zukauf</StatusPill> <span className="pl-mono">{formatZahl(d.zukauf)}</span></span>
                </div>
              </>
            ) : (
              (d || fehler ? <p className="pl-muted" role="status">{d ? "Noch keine Komponenten." : "Keine Daten."}</p> : <Skeleton variant="text" />)
            )}
          </section>
        </aside>
      </div>
    </>
  );
}
