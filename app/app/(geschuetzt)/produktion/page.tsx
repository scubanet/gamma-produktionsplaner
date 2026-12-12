"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Button, Card, Checkbox, DataTable, KpiTile, Notice, SegmentedControl, Select, StatusPill, TextField, type DataTableColumn, Skeleton, EmptyState } from "@/lib/planer";
import { suchen } from "@/lib/suche";
import { useSchmal } from "@/lib/schmal";
import { supabase } from "@/lib/supabase";
import { saisonAktuell } from "@/lib/saison";
import { formatDatum, formatMenge, formatZahl } from "@/lib/format";
import {
  filtern, konservierungText, leerwert, mitAufgaben, mitZuteilung, naechsteSortierung, OHNE_ZUSTAENDIG, saisonZeilen, sortieren, SORT_SPALTEN, spiele, spielZeilen,
  type BedarfZeile, type SpielBedarf, type ListeZeile, type Richtung, type SortFeld, type Zeile, type ZuteilungKurz,
} from "@/lib/produktionsliste";
import { aufgabenAus, fortschritt, fortschrittText, personen as personenAus, schluessel, type Aufgabe, type ChecklisteZeile } from "@/lib/checkliste";
import { checklisteSpeichern } from "@/lib/checkliste-speichern";
import type { TeilKomponente } from "@/lib/teilproduktion";
import { alleSeiten } from "@/lib/seiten";
import { RezeptLink } from "@/components/RezeptLink";
import { KleinanlassProduktion } from "@/components/produktion/KleinanlassProduktion";
import { ansichtLesen, type PassAnsicht } from "@/lib/kleinanlass";
import { ZustaendigDialog } from "@/components/produktion/ZustaendigDialog";
import { KomponenteBearbeiten } from "@/components/KomponenteBearbeiten";
import { useEingabenSchutz } from "@/components/EingabenSchutz";
import { useStufe } from "@/components/Anmeldung";
import { darf } from "@/lib/stufe";
import type { Hinweis, Regeneration, System, Zuteilung } from "@/lib/systemzuteilung";

type Bearbeiten = { zeile: Zuteilung; hinweise: Hinweis[]; systeme: System[]; regenerationen: Regeneration[] };
import { anlassOptionen, gueltigeWahl, wahlLesen, wahlMerken } from "@/lib/kontext";
import { mengenKontrollen, wellenKontrolle, WELLEN_ERWARTET, zeigtAbgleich, type Kontrolle } from "@/lib/kontrollwerte";
import { excelExport } from "@/lib/export";
import { fehlerText } from "@/lib/fehler";

type Anlass = { id: string; name: string; datum: string | null; datum_bis: string | null; saison_id: string | null; saison: { name: string } | null; menuelinie: { id: string; name: string }[] };
type AnlassListe = ListeZeile & { anlass_id: string | null };
type Daten = { anlass: Anlass; anlaesse: Anlass[]; listeAnlass: AnlassListe[] | null; liste: ListeZeile[]; bedarf: BedarfZeile[]; wellen: (number | null)[]; checkliste: ChecklisteZeile[]; proSpiel: SpielBedarf[]; zuteilung: ZuteilungKurz[]; rezepte: Map<string, { slug: string; status: string }>; systemName: Map<string, string>; teile: Map<string, TeilKomponente> };

const STATUS_PILL: Record<string, "ok" | "warn" | "info"> = { ok: "ok", offen: "warn", Zukauf: "info" };
const HALTBARKEIT_HINWEIS = "Annahme aus der Excel (rot markiert), noch mit Philipp und dem Küchenchef zu bestätigen. Wellen und Start hängen davon ab.";

async function laden(): Promise<Daten> {
  // Anlass mit Menülinien: im Pilot der Spengler Cup.
  const [a, aktuell] = await Promise.all([
    supabase.from("anlass").select("id, name, datum, datum_bis, saison_id, saison(name), menuelinie(id, name)").order("datum"),
    saisonAktuell(),
  ]);
  if (a.error) throw a.error;
  // Nur Anlässe mit Saison: Kleinanlässe (produktion = 'anlass') haben keine Saison und laufen nicht in den Wellen.
  // Zuerst die aktuelle Saison (saison_aktuell, wie Küchenpass und Wellen), sonst der erste Anlass mit Saison.
  const mitLinien = (a.data as unknown as Anlass[]).filter((x) => x.saison_id && x.menuelinie.length > 0);
  const anlass = mitLinien.find((x) => x.saison_id === aktuell) ?? mitLinien[0];
  if (!anlass?.saison_id) throw new Error("Kein Anlass mit Saison und Menülinien gefunden.");

  const saisonId = anlass.saison_id;
  // Checkliste: eine Zeile pro Komponente und Welle, kann über 1000 Zeilen haben.
  const checklisteLaden = alleSeiten<ChecklisteZeile>((von, bis) =>
    supabase.from("produktion_checkliste").select("*").eq("saison_id", saisonId).order("komponente_id").order("welle_nr").range(von, bis),
  );
  const anlassIds = (a.data as unknown as Anlass[]).filter((x) => x.saison_id === anlass.saison_id).map((x) => x.id);
  // Bedarf je Spiel: Services × Gerichte × Komponenten, kann über 1000 Zeilen haben.
  const proSpielLaden = alleSeiten<SpielBedarf>((von, bis) =>
    supabase.from("service_gericht_bedarf").select("*").in("anlass_id", anlassIds).order("reihenfolge").order("service_id").order("komponente_id").range(von, bis),
  );
  // Konservierung und Rezept je Komponente: Produktionssystem und Lagerart aus der Systemzuteilung.
  const zuteilungLaden = alleSeiten<ZuteilungKurz>((von, bis) =>
    supabase.from("komponente_zuteilung").select("id, produktion, lager_0_2, lager_tk, lager_trocken, rezept_id").order("id").range(von, bis),
  );
  const rezepteLaden = alleSeiten<{ id: string; slug: string; status: string }>((von, bis) => supabase.from("rezept").select("id, slug, status").order("id").range(von, bis));
  const systemeLaden = supabase.from("produktionssystem").select("code, name");
  // Teilmengen pro Komponente (Migration 20261201170000); fehlt die View noch, ohne Teilmengen.
  const teileLaden = supabase.from("teilproduktion_komponente").select("*").eq("saison_id", saisonId).then((r) => (r.error ? [] : (r.data ?? [])));
  // Mengen pro Anlass (Migration 37). Fehlt die View noch, bleibt die Liste bei der ganzen Saison und die Wahl des Anlasses entfällt.
  const listeAnlassLaden: Promise<AnlassListe[] | null> = alleSeiten<AnlassListe>((von, bis) =>
    supabase.from("produktionsliste_anlass").select("*").in("anlass_id", anlassIds).order("anlass_id").order("komponente_id").order("einheit_total").range(von, bis),
  ).catch(() => null);
  // Produktionsliste und Bedarf je Anlass: der Bedarf der Saison hat über 1000 Zeilen (12.12.: 1596), darum seitenweise.
  // Der Bedarf hat keinen eigenen Schlüssel: nach allen beschreibenden Spalten sortiert, damit keine Zeile doppelt oder gar nicht kommt.
  const listeLaden = alleSeiten<ListeZeile>((von, bis) =>
    supabase.from("produktionsliste").select("*").eq("saison_id", saisonId).order("komponente_id").order("einheit_total").range(von, bis),
  );
  const bedarfLaden = alleSeiten<BedarfZeile>((von, bis) =>
    supabase.from("anlass_komponente_bedarf").select("*").in("anlass_id", anlassIds)
      .order("anlass_id").order("menuelinie_id").order("gang").order("gericht").order("komponente_id").order("einheit").order("menge_pro_gast").order("anteil").order("gaeste")
      .range(von, bis),
  );
  const rest = await Promise.all(WELLEN_ERWARTET.map(([tage]) => supabase.rpc("wellen_anzahl", { p_saison: saisonId, p_haltbarkeit: tage })));
  for (const r of rest) if (r.error) throw r.error;
  const [liste, bedarf] = await Promise.all([listeLaden, bedarfLaden]);
  const checkliste = await checklisteLaden;
  const proSpiel = await proSpielLaden;
  const listeAnlass = await listeAnlassLaden;
  const wellen = rest.map((w) => ((w as { data: unknown }).data as number | null) ?? null);
  const [zuteilung, rezepte, systeme, teile] = await Promise.all([zuteilungLaden, rezepteLaden, systemeLaden, teileLaden]);
  if (systeme.error) throw systeme.error;
  return {
    anlass, anlaesse: (a.data as unknown as Anlass[]).filter((x) => x.saison_id === anlass.saison_id), listeAnlass, liste, bedarf, wellen, checkliste, proSpiel, zuteilung,
    rezepte: new Map(rezepte.map((r) => [r.id, { slug: r.slug, status: r.status }])),
    systemName: new Map((systeme.data ?? []).map((s) => [s.code, s.name])),
    teile: new Map(teile.flatMap((t) => (t.komponente_id ? [[t.komponente_id, t] as const] : []))),
  };
}

const ANSICHT_SPEICHER = "gamma.produktionsliste.ansicht";

/** Die Produktionsliste kennt keine Ansicht «Lager» (nur der Küchenpass): dort gilt die Saison. */
const ansichtListe = (text: string | null): PassAnsicht => {
  const a = ansichtLesen(text);
  return a === "lager" ? "saison" : a;
};

/** Ansicht beim Öffnen: aus der Adresse, sonst wie zuletzt auf diesem Gerät, sonst die Saison (wie im Küchenpass). */
function ansichtStart(): PassAnsicht {
  if (typeof window === "undefined") return "saison";
  const p = new URLSearchParams(window.location.search);
  if (p.get("ansicht")) return ansichtListe(p.get("ansicht"));
  try {
    return ansichtListe(window.localStorage.getItem(ANSICHT_SPEICHER));
  } catch {
    return "saison";
  }
}

/** Produktionsliste: oben die Wahl «Saison» (Wellen) oder «Kleinanlässe» (Produktion pro Anlass). Die Wahl bleibt pro Gerät. */
export default function Produktionsliste() {
  const [ansicht, setAnsicht] = useState<PassAnsicht>(ansichtStart);
  const umschalter = (
    <SegmentedControl
      label="Produktion"
      value={ansicht}
      onChange={(v) => {
        const a = ansichtListe(v);
        setAnsicht(a);
        try {
          window.localStorage.setItem(ANSICHT_SPEICHER, a);
        } catch {
          // Ohne Speicher (privates Fenster) gilt die Wahl bis zum Neuladen.
        }
        window.history.replaceState(null, "", a === "anlaesse" ? "/produktion/?ansicht=anlaesse" : "/produktion/");
      }}
      options={[{ value: "saison", label: "Saison" }, { value: "anlaesse", label: "Kleinanlässe" }]}
    />
  );
  return ansicht === "anlaesse" ? <KleinanlassProduktion umschalter={umschalter} /> : <ProduktionslisteSaison umschalter={umschalter} />;
}

function ProduktionslisteSaison({ umschalter }: { umschalter: ReactNode }) {
  const stufe = useStufe();
  const planen = darf(stufe, "planen");
  const [daten, setDaten] = useState<Daten | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [exportFehler, setExportFehler] = useState<string | null>(null);
  const [kategorie, setKategorie] = useState("");
  const [status, setStatus] = useState("");
  const [linie, setLinie] = useState("");
  // Gewählter Anlass; leer = alle Anlässe der Saison. Gemerkt im Browser.
  const [anlassWahl, setAnlassWahl] = useState("");
  const [exportLaeuft, setExportLaeuft] = useState(false);
  const [aufgaben, setAufgaben] = useState<Map<string, Aufgabe>>(new Map());
  const [sortFeld, setSortFeld] = useState<SortFeld>("kategorie");
  const [richtung, setRichtung] = useState<Richtung>("auf");
  const [suche, setSuche] = useState("");
  const [meldung, setMeldung] = useState("");
  const schmal = useSchmal();
  const meldungRef = useRef<HTMLParagraphElement>(null);
  const [erledigt, setErledigt] = useState<"" | "offen" | "erledigt">("");
  const [zustaendig, setZustaendig] = useState("");
  const [mehrFilter, setMehrFilter] = useState(false);
  const [dialog, setDialog] = useState<Zeile | null>(null);
  const [aktionsFehler, setAktionsFehler] = useState<string | null>(null);
  const [bearbeiten, setBearbeiten] = useState<Bearbeiten | null>(null);
  // Ungespeicherte Eingaben in der Bearbeiten-Spalte: vor dem Wechsel der Zeile nachfragen.
  const schutz = useEingabenSchutz();
  // Spalte oder Dialog wird beim Öffnen festgelegt und bleibt, bis geschlossen ist: wechselte die Darstellung beim Drehen
  // des Tablets, würde das Formular neu aufgebaut und die Eingaben wären weg.
  const [modus, setModus] = useState<boolean | null>(null);
  if (!bearbeiten && modus !== null) setModus(null);
  if (bearbeiten && modus === null) setModus(schmal);
  const alsDialog = modus ?? schmal;
  const [oeffnet, setOeffnet] = useState<string | null>(null);
  const [stamm, setStamm] = useState<{ systeme: System[]; regenerationen: Regeneration[] } | null>(null);

  /** Liste neu rechnen lassen: Status, Haltbarkeit, Wellen und Start hängen an der Zuteilung. */
  function neuLaden() {
    laden().then((d) => {
      setDaten(d);
      setAufgaben(aufgabenAus(d.checkliste));
      // Die aktuelle Wahl bleibt; nur wenn es den Anlass nicht mehr gibt, zurück auf alle (dann auch ohne Spiel).
      if (d.listeAnlass && anlassWahl && !gueltigeWahl(anlassWahl, d.anlaesse)) {
        setAnlassWahl("");
        setLinie("");
        wahlMerken("");
      }
    }, (e: Error) => setFehler(fehlerText(e)));
  }

  /** Komponente mit Zuteilung, Prüfhinweisen und Stammdaten laden und den Dialog der Systemzuteilung öffnen. */
  async function komponenteOeffnen(z: Zeile) {
    if (!z.komponenteId || oeffnet) return;
    setOeffnet(z.komponenteId);
    setAktionsFehler(null);
    const [zu, hi, sy, re] = await Promise.all([
      supabase.from("komponente_zuteilung").select("*").eq("id", z.komponenteId).maybeSingle(),
      // seiten: klein (Hinweise einer Komponente)
    supabase.from("komponente_pruefhinweis").select("*").eq("komponente_id", z.komponenteId),
      stamm ? Promise.resolve({ data: stamm.systeme, error: null }) : supabase.from("produktionssystem").select("*").order("reihenfolge"),
      stamm ? Promise.resolve({ data: stamm.regenerationen, error: null }) : supabase.from("regenerationsart").select("*").order("reihenfolge"),
    ]);
    setOeffnet(null);
    const f = zu.error ?? hi.error ?? sy.error ?? re.error;
    if (f) return setAktionsFehler(`${z.komponente}: ${fehlerText(f)}`);
    if (!zu.data) return setAktionsFehler(`${z.komponente}: Komponente nicht gefunden.`);
    const s = { systeme: sy.data ?? [], regenerationen: re.data ?? [] };
    setStamm(s);
    setBearbeiten({ zeile: zu.data, hinweise: hi.data ?? [], ...s });
  }

  useEffect(() => {
    laden().then((d) => {
      setDaten(d);
      setAufgaben(aufgabenAus(d.checkliste));
      // Gemerkte Wahl des Anlasses beim ersten Laden übernehmen.
      if (d.listeAnlass) setAnlassWahl(gueltigeWahl(wahlLesen(), d.anlaesse));
    }, (e: Error) => setFehler(fehlerText(e)));
  }, []);

  const alle = useMemo(() => {
    if (!daten) return [];
    // Mit gewähltem Anlass: Mengen dieses Anlasses aus der Datenbank; Wellen und Start bleiben die der Saison.
    const liste = anlassWahl && daten.listeAnlass ? daten.listeAnlass.filter((x) => x.anlass_id === anlassWahl) : daten.liste;
    const bedarf = anlassWahl ? daten.bedarf.filter((b) => b.anlass_id === anlassWahl) : daten.bedarf;
    const roh = linie ? spielZeilen(daten.proSpiel, liste, linie) : saisonZeilen(liste, bedarf);
    return sortieren(mitAufgaben(mitZuteilung(roh, daten.zuteilung, daten.rezepte), fortschritt(aufgaben.values())), sortFeld, richtung);
  }, [daten, linie, anlassWahl, aufgaben, sortFeld, richtung]);
  const zeilen = useMemo(
    () => suchen(filtern(alle, { kategorie, status, erledigt, zustaendig }), suche, (z) => [z.komponente, z.kategorie, z.gericht, z.gang, ...z.zustaendige, ...z.produktion, z.lagerung]),
    [alle, kategorie, status, erledigt, zustaendig, suche],
  );
  const personen = useMemo(() => personenAus(aufgaben.values()), [aufgaben]);
  const erledigtZahl = alle.filter((z) => z.erledigtAm).length;

  /** Zuständig oder Erledigt für die genannten Wellen einer Komponente speichern; die Datenbank setzt Zeitpunkt und Person. */
  async function aufgabeSpeichern(komponenteId: string, wellen: number[], teil: { zustaendig: string | null } | { erledigt_am: string | null }): Promise<string | null> {
    if (!daten?.anlass.saison_id) return "Keine Saison geladen.";
    if (!wellen.length) return "Für diese Komponente gibt es keinen Eintrag in der Checkliste.";
    const vorher = new Map(aufgaben);
    setAufgaben((m) => {
      const k = new Map(m);
      for (const nr of wellen) {
        const alt = k.get(schluessel(komponenteId, nr));
        k.set(schluessel(komponenteId, nr), { komponente_id: komponenteId, welle_nr: nr, zustaendig: alt?.zustaendig ?? null, erledigt_am: alt?.erledigt_am ?? null, ...teil });
      }
      return k;
    });
    const r = await checklisteSpeichern(daten.anlass.saison_id, komponenteId, wellen, teil);
    if ("fehler" in r) {
      setAufgaben(vorher);
      return r.fehler;
    }
    setAufgaben((m) => {
      const k = new Map(m);
      for (const a of r.zeilen) k.set(schluessel(a.komponente_id, a.welle_nr), a);
      return k;
    });
    return null;
  }

  /** Direkt abhaken geht nur bei genau einer Welle (oder ohne Welle); sonst im Wellenplan pro Welle. */
  async function abhaken(z: Zeile, an: boolean) {
    if (!z.komponenteId || z.wellenNr.length !== 1) return;
    setAktionsFehler(null);
    const f = await aufgabeSpeichern(z.komponenteId, z.wellenNr, { erledigt_am: an ? new Date().toISOString() : null });
    if (f) {
      setMeldung("");
      setAktionsFehler(`${z.komponente}: ${f}`);
    } else setMeldung(an ? `${z.komponente} als erledigt gespeichert.` : `${z.komponente} wieder offen.`);
  }
  /** Nach dem Speichern der Zuteilung: Status, Haltbarkeit, Wellen und Start hängen daran, darum die Liste neu rechnen. */
  function komponenteGespeichert(z: Zuteilung, _h: Hinweis[], gespeichert: boolean) {
    if (!gespeichert) return;
    setMeldung(`${z.name} gespeichert: Status ${z.status}. Liste neu gerechnet.`);
    neuLaden();
  }
  const gewaehlt = bearbeiten ? zeilen.find((z) => z.komponenteId === bearbeiten.zeile.id) ?? null : null;
  const kategorien = useMemo(() => [...new Set((daten?.liste ?? []).map((l) => l.kategorie ?? ""))].filter(Boolean).sort((a, b) => a.localeCompare(b, "de-CH")), [daten]);

  const kontrollen: Kontrolle[] = daten
    ? [...mengenKontrollen(daten.liste, daten.bedarf), ...WELLEN_ERWARTET.map(([t, e], i) => wellenKontrolle(t, e, daten.wellen[i]))]
    : [];
  const abweichungen = kontrollen.filter((k) => k.ok === false).length;

  const warten = fehler ? "–" : <Skeleton variant="zahl" />;
  // «linie» hält den gewählten Service (Spiel); leer = ganze Saison.
  const spielListe = useMemo(() => spiele((daten?.proSpiel ?? []).filter((b) => !anlassWahl || b.anlass_id === anlassWahl)), [daten, anlassWahl]);
  const gewaehlterAnlass = daten?.anlaesse.find((x) => x.id === anlassWahl) ?? null;
  // Kopf, Export und Abgleich beziehen sich auf den gewählten Anlass, sonst auf den Anlass mit Menülinien (im Pilot der Spengler Cup).
  const kopfAnlass = gewaehlterAnlass ?? daten?.anlass ?? null;
  const spiel = spielListe.find((s) => s.id === linie) ?? null;
  const linienName = spiel?.name;
  const fruehesterStart = zeilen.map((z) => z.startAb).filter((d): d is string => !!d).sort()[0] ?? null;

  // «Speichern und nächste»: die nächste Zeile der gefilterten Liste mit einer anderen Komponente.
  const stelle = gewaehlt ? zeilen.indexOf(gewaehlt) : -1;
  const naechsteZeile = stelle >= 0 ? zeilen.slice(stelle + 1).find((z) => z.komponenteId && z.komponenteId !== gewaehlt?.komponenteId) ?? null : null;

  const spalten: DataTableColumn[] = [
    {
      key: "erledigt",
      label: "Erledigt",
      sortable: true,
      render: (r) => {
        const z = r as unknown as Zeile;
        // Mehrere Wellen: Stand zeigen, abgehakt wird pro Welle im Wellenplan.
        if (z.wellenNr.length > 1)
          return (
            <Button href="/produktion/wellen/" ariaLabel={`${z.komponente}: ${fortschrittText({ wellen: z.wellenNr, erledigt: z.wellenErledigt })} erledigt, im Wellenplan abhaken`}>
              {fortschrittText({ wellen: z.wellenNr, erledigt: z.wellenErledigt })}
            </Button>
          );
        return (
          <Checkbox
            label={<span className="pl-sr">{`${z.komponente} erledigt`}</span>}
            checked={!!z.erledigtAm}
            onChange={(e) => abhaken(z, (e as { target: HTMLInputElement }).target.checked)}
          />
        );
      },
    },
    {
      key: "komponente",
      label: "Komponente",
      sortable: true,
      subKey: "unterzeile",
      render: (r) => {
        const name = <RezeptLink name={r.komponente as string} slug={r.rezeptSlug as string | null} status={r.rezeptStatus as string | null} />;
        return r.erledigtAm ? <s className="pl-muted">{name}</s> : name;
      },
    },
    // Gleich neben dem Namen: so bleibt der Knopf sichtbar, auch wenn die Detailspalte die Tabelle schmal macht.
    // Ohne «planen» (Stufe «Küche») gibt es die Spalte nicht.
    ...(planen ? [{
      key: "bearbeiten",
      label: <span className="pl-sr">Bearbeiten</span>,
      printHidden: true,
      render: (r) => (
        <Button ariaLabel={`${r.komponente as string} bearbeiten`} onClick={() => schutz.mitSchutz(() => komponenteOeffnen(r as unknown as Zeile))} disabled={!r.komponenteId || oeffnet !== null}>
          {oeffnet === r.komponenteId ? "Lädt …" : "Bearbeiten"}
        </Button>
      ),
    } satisfies DataTableColumn] : []),
    { key: "kategorie", label: "Kategorie", sortable: true },
    {
      key: "zustaendig",
      label: "Zuständig",
      sortable: true,
      render: (r) =>
        planen ? (
          <span className="pl-print-hide">
            <Button variant={r.zustaendig ? "secondary" : "dashed"} onClick={() => setDialog(r as unknown as Zeile)} ariaLabel={`Zuständig für ${r.komponente as string}`}>
              {(r.zustaendig as string | null) ?? "+ Zuständig"}
            </Button>
          </span>
        ) : (
          ((r.zustaendig as string | null) ?? "–")
        ),
    },
    { key: "status", label: "Status", render: (r) => <StatusPill status={STATUS_PILL[r.status as string] ?? "neutral"}>{r.status as string}</StatusPill> },
    { key: "menge", label: linie ? "Menge Spiel" : anlassWahl ? "Menge Anlass" : "Menge Saison", numeric: true, sortable: true, render: (r) => formatMenge(r.menge as number | null, r.einheit as string | null) },
    {
      key: "konservierung",
      label: "Konservierung",
      render: (r) => {
        const z = r as unknown as Zeile;
        const text = konservierungText(z);
        if (!text) return leerwert(z.status, "Konservierung");
        // Codes ausgeschrieben im Tooltip und für Screenreader.
        const lang = [...z.produktion.map((c) => daten?.systemName.get(c) ?? c), z.lagerung ? `Lagerung ${z.lagerung}` : null].filter(Boolean).join(", ");
        return <span title={lang} aria-label={lang}>{text}</span>;
      },
    },
    { key: "haltbarkeitTage", label: <span className="pl-assumed" title={HALTBARKEIT_HINWEIS}>Haltbarkeit</span>, numeric: true, sortable: true, render: (r) => (r.haltbarkeitTage === null ? leerwert(r.status as string, "Haltbarkeit") : `${r.haltbarkeitTage} Tage`) },
    { key: "wellen", label: "Wellen", numeric: true, sortable: true, render: (r) => (r.wellen === null ? leerwert(r.status as string, "Wellen") : String(r.wellen)) },
    { key: "startAb", label: "Start ab", numeric: true, sortable: true, render: (r) => (r.startAb === null ? leerwert(r.status as string, "Start") : formatDatum(r.startAb as string)) },
    { key: "herleitung", label: "Herleitung", detail: true, render: (r) => <span className="pl-small">{r.herleitung as string}</span> },
  ];
  const tabelle = zeilen.map((z) => ({
    ...z,
    unterzeile: [
      z.gericht ? `${z.gang} · ${z.gericht}` : "",
      z.erledigtAm ? `erledigt ${formatDatum(z.erledigtAm.slice(0, 10))}` : "",
      // Teilmengen: «Welle 1: 40 von 99 kg produziert, Rest 59 kg», Text der Datenbank.
      !z.erledigtAm && z.komponenteId ? (daten?.teile.get(z.komponenteId)?.stand_text ?? "") : "",
    ].filter(Boolean).join(" · "),
  })) as unknown as Record<string, unknown>[];

  async function exportieren() {
    if (!daten) return;
    setExportLaeuft(true);
    setExportFehler(null);
    try {
      const teil = linienName ? ` ${linienName}` : "";
      await excelExport(zeilen, `Produktionsliste ${kopfAnlass?.name ?? daten.anlass.name}${teil}.xlsx`, !!linie);
    } catch (e) {
      setExportFehler(fehlerText(e));
    } finally {
      setExportLaeuft(false);
    }
  }

  const weitereAktiv = [kategorie, erledigt, zustaendig].filter(Boolean).length;
  const mehrFilterSichtbar = mehrFilter || weitereAktiv > 0;

  return (
    <>
      <header className="pl-head">
        <div>
          <div className="pl-crumb">
            {daten ? `${daten.anlass.saison?.name ?? "[Saison]"} · ${gewaehlterAnlass ? `${gewaehlterAnlass.name} ${formatDatum(gewaehlterAnlass.datum)}–${formatDatum(gewaehlterAnlass.datum_bis)}` : daten.listeAnlass ? "alle Anlässe" : `${daten.anlass.name} ${formatDatum(daten.anlass.datum)}–${formatDatum(daten.anlass.datum_bis)}`}` : "Produktionsplan"}
          </div>
          <h1 className="pl-h1">Produktionsliste{linienName ? ` – ${linienName}` : ""}</h1>
        </div>
        <div className="pl-actions pl-print-hide">
          <Button icon="print" onClick={() => window.print()} disabled={!daten}>Drucken / PDF</Button>
          <Button variant="primary" onClick={exportieren} disabled={!daten || exportLaeuft}>
            {exportLaeuft ? "Excel wird erstellt …" : "Excel exportieren"}
          </Button>
        </div>
      </header>

      <div className="pl-print-hide">{umschalter}</div>
      {fehler ? <Notice role="alert" title="Produktionsliste nicht geladen">{fehler}</Notice> : null}
      {exportFehler ? <Notice role="alert" title="Excel-Export fehlgeschlagen">{exportFehler}</Notice> : null}
      {aktionsFehler ? <Notice role="alert" title="Nicht gespeichert">{aktionsFehler}</Notice> : null}
      <p className="pl-small pl-print-hide" role="status" tabIndex={-1} ref={meldungRef}>{meldung}</p>

      <div className="pl-grid-3 pl-print-hide">
        {daten?.listeAnlass ? (
          <Select
            id="filter-anlass"
            label="Anlass"
            value={anlassWahl}
            onChange={(v) => {
              setAnlassWahl(v);
              setLinie("");
              wahlMerken(v);
            }}
            hint="Mengen des Anlasses; Wellen und Start gelten für die Saison"
            options={anlassOptionen(daten.anlaesse.map((x) => ({ id: x.id, name: x.name, datum: x.datum, menuelinien: x.menuelinie.length })))}
          />
        ) : null}
        <Select
          id="filter-linie"
          label="Spiel"
          value={linie}
          onChange={setLinie}
          hint="Jedes Spiel einzeln, auch wenn mehrere dasselbe Menü haben"
          options={[{ value: "", label: anlassWahl ? "Alle Spiele (Anlass)" : "Alle Spiele (Saison)" }, ...spielListe.map((s) => ({ value: s.id, label: `${s.name} · ${s.datum ? formatDatum(s.datum) : "[Datum]"} · Menü «${s.menuelinie ?? "[Menülinie]"}»` }))]}
        />
        <TextField
          id="suche"
          type="search"
          label="Suchen"
          placeholder="Komponente, Gericht oder Person"
          value={suche}
          onChange={(e) => setSuche((e as { target: HTMLInputElement }).target.value)}
        />
        <div>
          <div className="pl-label">Status</div>
          <SegmentedControl
            label="Status"
            value={status}
            onChange={setStatus}
            options={[{ value: "", label: "Alle" }, { value: "ok", label: "ok" }, { value: "offen", label: "offen" }, { value: "Zukauf", label: "Zukauf" }]}
          />
        </div>
      </div>

      {/* Selten gebrauchte Filter eingeklappt (Durchsicht 04.12.2026, U7); offen, solange einer gesetzt ist. */}
      <div className="pl-actions pl-print-hide">
        {weitereAktiv ? (
          <Button onClick={() => { setKategorie(""); setErledigt(""); setZustaendig(""); }}>{`Weitere Filter zurücksetzen (${weitereAktiv} aktiv)`}</Button>
        ) : (
          <Button onClick={() => setMehrFilter((m) => !m)}>{mehrFilterSichtbar ? "Weniger Filter" : "Weitere Filter: Kategorie, Erledigt, Zuständig"}</Button>
        )}
      </div>
      {mehrFilterSichtbar ? (
      <div className="pl-grid-3 pl-print-hide">
        <Select
          id="filter-kategorie"
          label="Kategorie"
          value={kategorie}
          onChange={setKategorie}
          options={[{ value: "", label: "Alle Kategorien" }, ...kategorien.map((k) => ({ value: k, label: k }))]}
        />
        <div>
          <div className="pl-label">Erledigt</div>
          <SegmentedControl
            label="Erledigt"
            value={erledigt}
            onChange={(v) => setErledigt(v as "" | "offen" | "erledigt")}
            options={[{ value: "", label: "Alle" }, { value: "offen", label: "noch offen" }, { value: "erledigt", label: "erledigt" }]}
          />
        </div>
        <Select
          id="filter-zustaendig"
          label="Zuständig"
          value={zustaendig}
          onChange={setZustaendig}
          options={[{ value: "", label: "Alle" }, { value: OHNE_ZUSTAENDIG, label: "niemand eingetragen" }, ...personen.map((p) => ({ value: p, label: p }))]}
        />
      </div>
      ) : null}

      <div className="pl-split">
        <div className="pl-split__liste">
          <div className="pl-grid-4">
            <KpiTile label="Zeilen in der Liste" value={daten ? formatZahl(zeilen.length) : warten} detail={daten ? `von ${formatZahl(alle.length)}, nach Filter` : undefined} />
            <KpiTile label="Erledigt" value={daten ? `${formatZahl(erledigtZahl)} von ${formatZahl(alle.length)}` : warten} detail="alle Wellen der Komponente abgehakt" />
            <KpiTile label="davon Zukauf" value={daten ? formatZahl(zeilen.filter((z) => z.status === "Zukauf").length) : warten} detail="CF-Stufe 4 oder 5" />
            <KpiTile label="Frühester Start" value={daten ? formatDatum(fruehesterStart) : warten} detail="Start ab aus Haltbarkeit und Anlassdaten" />
          </div>

          <Card title="Komponenten" meta={`${spiel ? `Menge für ${spiel.name}: ${spiel.gaeste === null ? "[Gäste]" : formatZahl(spiel.gaeste)} Gäste, Spiel am ${spiel.datum ? formatDatum(spiel.datum) : "[Datum]"}, Anlieferung ${spiel.anlieferung ? formatDatum(spiel.anlieferung) : "[Datum]"}; Haltbarkeit, Wellen und Start gelten für die Saison` : gewaehlterAnlass ? `Menge über alle Spiele von ${gewaehlterAnlass.name}; Haltbarkeit, Wellen und Start gelten für die Saison` : "Menge über alle Spiele der Saison"}. Abgehakt wird pro Welle: bei einer Welle direkt hier, bei mehreren im Wellenplan. Zuständig gilt hier für alle Wellen der Komponente.`}>
            {daten ? (
              zeilen.length ? (
                <DataTable
                  columns={spalten}
                  rows={tabelle}
                  isSelected={(r) => !!bearbeiten && r.komponenteId === bearbeiten.zeile.id}
                  sort={{ key: Object.keys(SORT_SPALTEN).find((k) => SORT_SPALTEN[k] === sortFeld) ?? "kategorie", dir: richtung }}
                  onSort={(k) => {
                    const n = naechsteSortierung({ feld: sortFeld, richtung }, SORT_SPALTEN[k]);
                    setSortFeld(n.feld);
                    setRichtung(n.richtung);
                  }}
                />
              ) : gewaehlterAnlass && !alle.length ? (
                <EmptyState title={`${gewaehlterAnlass.name} hat noch keine Menülinie`} text="Ohne Menülinie und Service gibt es keinen Bedarf und keine Produktionsliste." actionLabel="Anlass öffnen" href={`/anlaesse/bearbeiten/?id=${gewaehlterAnlass.id}`} />
              ) : (
                <EmptyState title={suche.trim() ? `Nichts gefunden für «${suche.trim()}»` : "Keine Komponenten für diese Filter"} actionLabel="Filter zurücksetzen" onAction={() => { setSuche(""); setKategorie(""); setStatus(""); setErledigt(""); setZustaendig(""); }} />
              )
            ) : fehler ? (
              <p className="pl-muted">Keine Daten, siehe Hinweis oben.</p>
            ) : (
              <Skeleton variant="zeile" label="Produktionsliste wird geladen" />
            )}
            <p className="pl-small">
              <span className="pl-assumed">Haltbarkeit</span>: {HALTBARKEIT_HINWEIS} [Haltbarkeit] = noch nicht zugeteilt (Status offen); – = trifft nicht zu (Zukauf oder nur vor Ort). Konservierung = Produktionssystem und Lagerart aus der Systemzuteilung{daten ? ` (${[...daten.systemName].map(([c, n]) => `${c} = ${n}`).join("; ")})` : ""}. Klick auf den Namen öffnet das Rezept; [Rezept] = noch keines verknüpft; «Rezept Entwurf» oder «Rezept Geprüft» = Rezept noch nicht freigegeben.
            </p>
          </Card>

          {/* Die Kontrollwerte aus der Excel gibt es nur für den Spengler Cup. */}
          {zeigtAbgleich(kopfAnlass?.name) ? (
          <details className="pl-details pl-print-hide">
            <summary>
              Abgleich Spengler Cup mit der Excel
              <span className="pl-small">{daten ? (abweichungen ? `${abweichungen} Abweichung(en)` : "alle Kontrollwerte gleich") : ""}</span>
            </summary>
            <DataTable
              columns={[
                { key: "label", label: "Kontrollwert" },
                { key: "excel", label: "Excel", numeric: true },
                { key: "app", label: "App", numeric: true, render: (r) => (r.app as string | null) ?? "[fehlt]" },
                { key: "ok", label: "Abgleich", render: (r) => (r.ok === null ? <StatusPill status="warn">fehlt</StatusPill> : r.ok ? <StatusPill status="ok">gleich</StatusPill> : <StatusPill status="critical">abweichend</StatusPill>) },
              ]}
              rows={kontrollen.map((k, i) => ({ id: i, ...k }))}
            />
          </details>
          ) : null}
        </div>

        {bearbeiten && !alsDialog ? (
          <aside className="pl-split__detail pl-print-hide" inert={oeffnet !== null} aria-busy={oeffnet !== null}>
            <KomponenteBearbeiten
              alsSpalte
              key={bearbeiten.zeile.id}
              zeile={bearbeiten.zeile}
              hinweise={bearbeiten.hinweise}
              systeme={bearbeiten.systeme}
              regenerationen={bearbeiten.regenerationen}
              onClose={() => setBearbeiten(null)}
              onGeaendert={schutz.melden}
              mitSchutz={schutz.mitSchutz}
              naechste={naechsteZeile ? { name: naechsteZeile.komponente, weiter: () => komponenteOeffnen(naechsteZeile) } : null}
              onAktualisiert={komponenteGespeichert}
              onNeuLaden={neuLaden}
              zusatz={
                gewaehlt ? (
                  <div className="pl-grid-2">
                    <div>
                      <div className="pl-label">{linie ? "Menge Spiel" : anlassWahl ? "Menge Anlass" : "Menge Saison"}</div>
                      <div className="pl-lead pl-mono">{formatMenge(gewaehlt.menge, gewaehlt.einheit)}</div>
                    </div>
                    <div>
                      <div className="pl-label">Wellen · Start ab</div>
                      <div className="pl-lead pl-mono">{gewaehlt.wellen ?? "–"} · {gewaehlt.startAb ? formatDatum(gewaehlt.startAb) : "–"}</div>
                    </div>
                    <div style={{ gridColumn: "1 / -1" }}>
                      <div className="pl-label">Herleitung</div>
                      <div className="pl-small">{gewaehlt.herleitung}</div>
                    </div>
                  </div>
                ) : undefined
              }
            />
          </aside>
        ) : null}
      </div>
      {dialog?.komponenteId ? (
        <ZustaendigDialog
          key={dialog.komponenteId}
          komponente={dialog.komponente}
          meta={dialog.kategorie}
          wert={dialog.zustaendige.length === 1 ? dialog.zustaendige[0] : null}
          bekannte={personen}
          hinweis={
            dialog.wellenNr.length > 1
              ? `Gilt für alle ${dialog.wellenNr.length} Wellen dieser Komponente.${dialog.zustaendige.length > 1 ? ` Heute eingetragen: ${dialog.zustaendige.join(", ")}.` : ""} Pro Welle ändern im Wellenplan.`
              : "Gilt für diese Komponente in dieser Saison."
          }
          entfernbar={dialog.zustaendige.length > 0}
          onClose={() => setDialog(null)}
          onSpeichern={async (n) => {
            const f = await aufgabeSpeichern(dialog.komponenteId!, dialog.wellenNr, { zustaendig: n });
            if (!f) setMeldung(n ? `Zuständig für ${dialog.komponente}: ${n}.` : `Zuständig für ${dialog.komponente} entfernt.`);
            return f;
          }}
        />
      ) : null}
      {bearbeiten && alsDialog ? (
        <KomponenteBearbeiten
          key={bearbeiten.zeile.id}
          zeile={bearbeiten.zeile}
          hinweise={bearbeiten.hinweise}
          systeme={bearbeiten.systeme}
          regenerationen={bearbeiten.regenerationen}
          onClose={() => setBearbeiten(null)}
          onGeaendert={schutz.melden}
          mitSchutz={schutz.mitSchutz}
          onAktualisiert={komponenteGespeichert}
          onNeuLaden={neuLaden}
        />
      ) : null}
      {schutz.dialog}
    </>
  );
}
