"use client";

import { PatisserieHinweis, usePatisserie } from "@/components/Patisserie";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button, Checkbox, DataTable, Dialog, Meldezeile, Notice, QrBild, SegmentedControl, Select, Skeleton, StatusPill, TextField } from "@/lib/planer";
import { supabase } from "@/lib/supabase";
import { merken, nachfuehren, useGemerkt } from "@/lib/zwischenspeicher";
import { DruckZustand } from "@/components/DruckZustand";
import * as Warteschlange from "@/lib/haken-warteschlange";
import { KUERZEL_FEHLT, kuerzelLesen, kuerzelMerken } from "@/lib/kuerzel";
import { KuerzelFeld } from "@/components/KuerzelFeld";
import { formatDatum, formatMinuten, formatZahl } from "@/lib/format";
import { heuteZuerich, plusTage } from "@/lib/kleinanlass";
import { checklisteSpeichern } from "@/lib/checkliste-speichern";
import { lagerIdAusSchluessel } from "@/lib/lagerproduktion";
import { fehlerText, istZeitlimit } from "@/lib/fehler";
import { qrMatrix } from "@/lib/qr";
import { alleSeiten } from "@/lib/seiten";
import { useStufe } from "@/components/Anmeldung";
import { darf } from "@/lib/stufe";
import { EinplanenDialog } from "@/components/kueche/EinplanenDialog";
import { LagerDialog } from "@/components/kueche/LagerDialog";
import { VerschiebenDialog } from "@/components/kueche/VerschiebenDialog";
import { verschiebbar } from "@/lib/verschieben";
import { PassAktionen } from "@/components/kueche/PassAktionen";
import { MeineAufgaben } from "@/components/kueche/MeineAufgaben";
import { KontrolleKurz } from "@/components/kueche/KontrolleKurz";
import { EmpfangMeldungen } from "@/components/kueche/EmpfangMeldungen";
import { ZuDrucken } from "@/components/kueche/ZuDrucken";
import { HeuteSpaeter } from "@/components/kueche/HeuteSpaeter";
import { einzelnLaden, jetzt, NACHLADEN_NACH, uebernehmen } from "@/lib/heute-laden";
import type { TeilHerkunft } from "@/lib/teilproduktion";
import { abhakbar, anlassVon, bezugVon, bisTag, buendelKopf, buendeln, dringendAnwenden, istDringend, markierbar, mengeVon, mengeVorne, sammelHaken, druckTage, druckTitel, faelligText, freitagAb, sonntagAb, gruppieren, heuteRezeptHref, rezeptSlugVon, istErledigt, istWochenendtag, istPatisserie, nachPosten, ohnePackliste, naechsteTage, POSTEN_OPTIONEN, postenLesen, postenTitel, stand, statusText, tagKurz, tageslisteHref, tagLesen, zielVon, type Buendel, type BuendelSumme, type Gruppierung, type PostenWahl, type TagesZeile } from "@/lib/tagesliste";
import { Seitenzweck } from "@/components/Seitenzweck";
import { ZuteilenDialog } from "@/components/kueche/ZuteilenDialog";
import { nurPerson, personText, stammFolge, zuteilungAnwenden, type Mitarbeiter, type PersonTag, type Zuteilung } from "@/lib/tagesplan";

const GRUPPIERUNG_SPEICHER = "gamma.heute.gruppierung";
const POSTEN_SPEICHER = "gamma.heute.posten";
const PERSON_SPEICHER = "gamma.heute.person";
const MELDE_DAUER = 6000;

/** Meldung unten; z fehlt bei «Meine Aufgaben» (dort ohne Rückgängig); b beim Sammel-Häkchen einer Gruppe. */
type Melde = { art: "ok" | "fehler"; text: string; z?: TagesZeile; b?: Buendel; an: boolean };

/** Totale der Gruppen (tagesliste_buendel). Fehlt die Funktion oder schlägt sie fehl, stehen die Mengen nebeneinander. */
async function summenLaden(tag: string): Promise<Map<string, BuendelSumme>> {
  let r = await supabase.rpc("tagesliste_buendel", { p_tag: tag });
  if (r.error && istZeitlimit(r.error)) r = await supabase.rpc("tagesliste_buendel", { p_tag: tag });
  return new Map((r.error ? [] : (r.data ?? [])).map((x) => [x.komponente_id, x]));
}

/** Tagesliste eines Tages; bei Abbruch wegen Zeitlimit (Datenbank kurz ausgelastet) ein zweiter Versuch. */
async function tageslisteLaden(tag: string) {
  const r = await supabase.rpc("tagesliste", { p_tag: tag });
  return r.error && istZeitlimit(r.error) ? supabase.rpc("tagesliste", { p_tag: tag }) : r;
}

type Geladen = { data: TagesZeile[] | null; error: { message: string; code?: string } | null; summen: Map<string, BuendelSumme>; zuteilung: Map<string, Zuteilung>; personen: PersonTag[]; dringend: Set<string> };

/**
 * Tagesliste und Totale in einem Aufruf: tagesliste_mit_summen rechnet die Liste nur einmal (Migration 20261212155408,
 * halbe Last gegenüber zwei Aufrufen). Fehlt die Funktion (älterer Datenbankstand), die zwei bisherigen Aufrufe.
 */
const merkname = (tag: string) => `heute|${tag}`;

async function heuteLaden(tag: string): Promise<Geladen> {
  // Tagesplan = dieselbe Liste mit Summen, dazu Zuteilung und Stunden pro Person (Migration 20261219093700). Fehlt er, die bisherige Liste.
  let p = await supabase.rpc("tagesplan", { p_tag: tag });
  if (p.error && istZeitlimit(p.error)) p = await supabase.rpc("tagesplan", { p_tag: tag });
  if (p.error?.code !== "PGRST202") {
    if (p.error) return { data: null, error: p.error, summen: new Map(), zuteilung: new Map(), personen: [], dringend: new Set() };
    const d = (p.data ?? {}) as { zeilen?: TagesZeile[]; summen?: BuendelSumme[]; zuteilung?: Zuteilung[]; personen?: PersonTag[]; dringend?: string[] };
    return {
      data: ohnePackliste(d.zeilen ?? []),
      error: null,
      summen: new Map((d.summen ?? []).map((x) => [x.komponente_id, x])),
      zuteilung: new Map((d.zuteilung ?? []).map((x) => [x.schluessel, x])),
      personen: d.personen ?? [],
      dringend: new Set(d.dringend ?? []),
    };
  }
  let r = await supabase.rpc("tagesliste_mit_summen", { p_tag: tag });
  if (r.error && istZeitlimit(r.error)) r = await supabase.rpc("tagesliste_mit_summen", { p_tag: tag });
  if (r.error?.code === "PGRST202") {
    const [z, summen] = await Promise.all([tageslisteLaden(tag), summenLaden(tag)]);
    return { data: z.data ? ohnePackliste(z.data) : z.data, error: z.error, summen, zuteilung: new Map(), personen: [], dringend: new Set() };
  }
  if (r.error) return { data: null, error: r.error, summen: new Map(), zuteilung: new Map(), personen: [], dringend: new Set() };
  const d = (r.data ?? {}) as { zeilen?: TagesZeile[]; summen?: BuendelSumme[] };
  return { data: ohnePackliste(d.zeilen ?? []), error: null, summen: new Map((d.summen ?? []).map((x) => [x.komponente_id, x])), zuteilung: new Map(), personen: [], dringend: new Set() };
}

/** Rezept je Komponente (komponente.rezept_id → rezept.slug), für den Knopf «Rezept». Ändert sich selten: einmal pro Besuch. */
async function rezeptSlugsLaden(): Promise<Map<string, string>> {
  const [komponenten, rezepte] = await Promise.all([
    alleSeiten<{ id: string; rezept_id: string | null }>((von, bis) => supabase.from("komponente").select("id, rezept_id").not("rezept_id", "is", null).order("id").range(von, bis)),
    alleSeiten<{ id: string; slug: string }>((von, bis) => supabase.from("rezept").select("id, slug").order("id").range(von, bis)),
  ]);
  const slug = new Map(rezepte.map((r) => [r.id, r.slug]));
  return new Map(komponenten.flatMap((k) => (k.rezept_id && slug.has(k.rezept_id) ? [[k.id, slug.get(k.rezept_id)!] as const] : [])));
}

/** Stammliste Produktion (Personen zum Zuteilen). Ändert sich selten: einmal pro Besuch. */
async function mitarbeiterLaden(): Promise<Mitarbeiter[]> {
  const r = await supabase.from("mitarbeiter").select("*").order("reihenfolge").order("name");
  return r.error ? [] : [...r.data].sort(stammFolge);
}

function personStart(): string {
  try {
    return window.localStorage.getItem(PERSON_SPEICHER) ?? "";
  } catch {
    return "";
  }
}

function postenStart(): PostenWahl {
  try {
    return postenLesen(window.localStorage.getItem(POSTEN_SPEICHER));
  } catch {
    return "alle";
  }
}

function gruppierungStart(): Gruppierung {
  try {
    return window.localStorage.getItem(GRUPPIERUNG_SPEICHER) === "bereich" ? "bereich" : "person";
  } catch {
    return "person";
  }
}

/** Ein Häkchen speichern: in die Tabelle, die zur Aufgabe gehört (gleiches Häkchen wie im Küchenpass). */
async function speichern(z: TagesZeile, tag: string, an: boolean, zeit = new Date().toISOString(), kuerzel: string | null = null): Promise<string | null> {
  const erledigt_am = an ? zeit : null;
  const k = an ? kuerzel : null;
  if (z.abhaken === "produktion") {
    const r = await checklisteSpeichern(z.saison_id, z.komponente_id, [z.welle_nr], { erledigt_am, kuerzel: k });
    return "fehler" in r ? r.fehler : null;
  }
  if (z.abhaken === "termin") {
    const r = an
      ? await supabase.rpc("termin_erledigen", { p_termin: z.termin_id, p_kuerzel: k ?? "" })
      : await supabase.rpc("termin_zuruecknehmen", { p_termin: z.termin_id });
    return r.error ? fehlerText(r.error) : null;
  }
  if (z.abhaken === "produktion_anlass") {
    const r = await supabase.from("produktion_aufgabe_anlass").upsert({ anlass_id: z.anlass_id, komponente_id: z.komponente_id, erledigt_am, kuerzel: k }).select("anlass_id");
    return r.error ? fehlerText(r.error) : null;
  }
  if (z.abhaken === "lagerproduktion") {
    // Lagerproduktion ohne Anlass: dasselbe Häkchen wie im Küchenpass «Lager».
    const id = lagerIdAusSchluessel(z.schluessel);
    if (!id) return "Lagerproduktion nicht gefunden.";
    const r = await supabase.from("lagerproduktion").update({ erledigt_am, kuerzel: k }).eq("id", id).select("id");
    return r.error ? fehlerText(r.error) : r.data?.length ? null : "Nicht gespeichert: keine Berechtigung.";
  }
  const r = an
    ? await supabase.from("tagesaufgabe_erledigt").upsert({ tag: z.faellig_am ?? tag, schluessel: z.schluessel, kuerzel: k }).select("tag")
    : await supabase.from("tagesaufgabe_erledigt").delete().eq("tag", z.faellig_am ?? tag).eq("schluessel", z.schluessel).select("tag");
  return r.error ? fehlerText(r.error) : null;
}

/** Tagesliste: alle Aufgaben eines Tages zum Abhaken (iPad) und als A4-Blatt zum Aushängen. */
/** Herkunft einer Produktionszeile für «Einplanen»; null bei Aufgaben, die keine Zeile der Checkliste sind. */
function herkunftVon(z: TagesZeile): TeilHerkunft | null {
  // Eingeplante Zeilen (Termin) gehören zur selben Herkunft: so lassen sie sich verschieben oder löschen (Meldung Dominik 06.12.2026).
  const produktion = z.abhaken === "produktion" || z.abhaken === "produktion_anlass" || z.abhaken === "termin";
  if (!produktion) return null;
  if (z.anlass_id) return { art: "anlass", anlassId: z.anlass_id, anlass: z.detail?.split(" · ")[1] ?? "" };
  if (z.saison_id && z.welle_nr) return { art: "welle", saisonId: z.saison_id, welle: z.welle_nr };
  return null;
}

export default function Heute() {
  const heute = heuteZuerich();
  const planen = darf(useStufe(), "planen");
  const [einplanen, setEinplanen] = useState<{ z: TagesZeile; h: TeilHerkunft } | null>(null);
  const [produktEinplanen, setProduktEinplanen] = useState(false);
  const [verschieben, setVerschieben] = useState<{ titel: string; zeilen: TagesZeile[] } | null>(null);
  const [tag, setTag] = useState(() => (typeof window === "undefined" ? heute : tagLesen(new URLSearchParams(window.location.search).get("tag"), heute)));
  const [nach, setNach] = useState<Gruppierung>(gruppierungStart);
  const [postenWahl, setPosten] = useState<PostenWahl>(postenStart);
  // Patisserie ausgeblendet (Knopf in der Kopfzeile, 19.12.2026): die Liste zeigt nur die Küche, die Auswahl «Posten» entfällt.
  const pat = usePatisserie();
  const patisserie = pat.kennung.komponenten;
  const posten: PostenWahl = pat.zeigen ? postenWahl : "kueche";
  const [zeilen, setZeilen] = useState<TagesZeile[] | undefined>(undefined);
  const [summen, setSummen] = useState<Map<string, BuendelSumme>>(() => new Map());
  const [zuteilung, setZuteilung] = useState<Map<string, Zuteilung>>(() => new Map());
  const [dringend, setDringend] = useState<Set<string>>(() => new Set());
  const [personen, setPersonen] = useState<PersonTag[]>([]);
  const [mitarbeiter, setMitarbeiter] = useState<Mitarbeiter[]>([]);
  const [person, setPerson] = useState<string>(personStart);
  const [zuteilen, setZuteilen] = useState<{ titel: string; zeilen: TagesZeile[]; aktuell: string | null } | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [melde, setMelde] = useState<Melde | null>(null);
  const [wartet, setWartet] = useState(0);
  const [rezeptSlugs, setRezeptSlugs] = useState<Map<string, string>>(() => new Map());
  const [kuerzel, setKuerzel] = useState(() => (typeof window === "undefined" ? "" : kuerzelLesen(heute)));
  const meldeZeit = useRef<number | undefined>(undefined);
  const laeuft = useRef(new Set<string>());
  /** Wann ein Häkchen zuletzt gespeichert wurde: ältere Antworten setzen es nicht zurück. */
  const gespeichert = useRef(new Map<string, number>());
  const nachladeZeit = useRef<number | undefined>(undefined);
  const aktuellerTag = useRef(tag);
  const [mehrere, setMehrere] = useState(false);
  const [druckListen, setDruckListen] = useState<{ tag: string; zeilen: TagesZeile[]; summen: Map<string, BuendelSumme> }[] | null>(null);

  // Rezepte einmal laden; fehlt etwas, steht einfach kein Knopf «Rezept».
  useEffect(() => {
    rezeptSlugsLaden().then(setRezeptSlugs, () => undefined);
    mitarbeiterLaden().then(setMitarbeiter, () => undefined);
  }, []);

  // Mehrere Tage: drucken, sobald alle Listen da sind; danach wieder die Liste des gewählten Tags.
  useEffect(() => {
    if (!druckListen) return;
    const alt = document.title;
    document.title = `${druckTitel(druckListen[0].tag)} bis ${formatDatum(druckListen[druckListen.length - 1].tag)}`;
    const fertig = () => {
      document.title = alt;
      setDruckListen(null);
    };
    window.addEventListener("afterprint", fertig, { once: true });
    const t = window.setTimeout(() => window.print(), 50);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("afterprint", fertig);
    };
  }, [druckListen]);

  const [einzeln] = useState(einzelnLaden);
  const laden = useCallback(
    (fuer: string, frisch = false) =>
      einzeln(fuer, frisch, async () => {
        const gestartet = jetzt();
        let r: Geladen;
        try {
          r = await merken(
            merkname(fuer),
            heuteLaden(fuer).then((x) => {
              if (x.error) throw x.error;
              return x;
            }),
          );
        } catch (e) {
          if (fuer === aktuellerTag.current) setFehler(fehlerText(e as Error));
          return;
        }
        // Inzwischen ein anderer Tag gewählt: diese Antwort gehört nicht mehr auf den Bildschirm.
        if (fuer !== aktuellerTag.current) return;
        setSummen(r.summen);
        setZuteilung(r.zuteilung);
        setPersonen(r.personen);
        setDringend(r.dringend);
        setFehler(null);
        // Häkchen, die ohne Netz gemerkt sind, überlagern den geladenen Stand, bis sie nachgesendet sind.
        const wartend = Warteschlange.lesen();
        setZeilen((alt) => Warteschlange.ueberlagern(uebernehmen(r.data ?? [], alt, gestartet, laeuft.current, gespeichert.current), fuer, wartend));
        setWartet(wartend.length);
      }),
    [einzeln],
  );

  const merkeGespeichert = useCallback((schluessel: string) => {
    gespeichert.current.set(schluessel, jetzt());
  }, []);

  /** Nach Häkchen: einmal nachladen, wenn kurz nichts mehr angetippt wurde. */
  const spaeterNachladen = useCallback(() => {
    window.clearTimeout(nachladeZeit.current);
    nachladeZeit.current = window.setTimeout(() => void laden(aktuellerTag.current, true), NACHLADEN_NACH);
  }, [laden]);
  useEffect(() => () => window.clearTimeout(nachladeZeit.current), []);

  // Zuletzt geladene Liste sofort zeigen, bis die frische da ist; Häkchen auf dem Gerät auch dort nachführen,
  // damit sie beim Zurückkommen nicht kurz fehlen.
  useGemerkt<Geladen>(merkname(tag), (g) => {
    if (zeilen) return;
    setSummen(g.summen);
    setZuteilung(g.zuteilung);
    setPersonen(g.personen);
    setDringend(g.dringend);
    setZeilen(Warteschlange.ueberlagern(g.data ?? [], tag, Warteschlange.lesen()));
  });
  useEffect(() => {
    if (zeilen) nachfuehren<Geladen>(merkname(tag), (g) => ({ ...g, data: zeilen, zuteilung, dringend }));
  }, [zeilen, zuteilung, dringend, tag]);

  useEffect(() => {
    aktuellerTag.current = tag;
    void laden(tag);
    // Häkchen anderer Geräte: jede Minute nachladen, aber nur, solange die Seite sichtbar ist
    // (Gerät gesperrt oder anderer Tab: keine Last auf der Datenbank); beim Zurückkommen gleich nachladen.
    const t = window.setInterval(() => {
      if (!document.hidden) void laden(tag);
    }, 60_000);
    const sichtbar = () => {
      if (!document.hidden) void laden(tag);
    };
    document.addEventListener("visibilitychange", sichtbar);
    return () => {
      window.clearInterval(t);
      document.removeEventListener("visibilitychange", sichtbar);
    };
  }, [tag, laden]);

  // Gemerkte Häkchen nachsenden: beim Öffnen, sobald das Netz zurück ist und jede Minute.
  const nachsenden = useCallback(async () => {
    const liste = Warteschlange.lesen<TagesZeile>();
    if (!liste.length) return;
    for (const h of liste) {
      const f = await speichern(h.zeile, h.tag, h.an, h.zeit, h.kuerzel ?? null);
      if (Warteschlange.istVerbindungsfehler(f)) break;
      Warteschlange.entfernen(h.schluessel, h.tag);
      if (f) setFehler(`${h.zeile.titel}: nachgesendetes Häkchen nicht gespeichert (${f})`);
    }
    setWartet(Warteschlange.lesen().length);
    void laden(tag, true);
  }, [laden, tag]);
  useEffect(() => {
    const online = () => void nachsenden();
    const start = window.setTimeout(online, 0);
    window.addEventListener("online", online);
    const t = window.setInterval(online, 60_000);
    return () => {
      window.clearTimeout(start);
      window.removeEventListener("online", online);
      window.clearInterval(t);
    };
  }, [nachsenden]);

  function melden(m: Melde | null) {
    window.clearTimeout(meldeZeit.current);
    setMelde(m);
    if (m?.art === "ok") meldeZeit.current = window.setTimeout(() => setMelde(null), MELDE_DAUER);
  }

  async function abhaken(z: TagesZeile, an: boolean) {
    if (an && !kuerzel) return melden({ art: "fehler", text: KUERZEL_FEHLT, z, an });
    laeuft.current.add(z.schluessel);
    const vorher = z;
    setZeilen((l) => l?.map((x) => (x.schluessel === z.schluessel ? { ...x, status: an ? "erledigt" : "offen", erledigt_am: an ? new Date().toISOString() : (null as unknown as string) } : x)));
    const zeit = new Date().toISOString();
    const f = await speichern(z, tag, an, zeit, kuerzel);
    laeuft.current.delete(z.schluessel);
    merkeGespeichert(z.schluessel);
    if (Warteschlange.istVerbindungsfehler(f)) {
      // Ohne Netz: Häkchen bleibt stehen und wird nachgesendet.
      Warteschlange.merken({ schluessel: z.schluessel, tag, an, zeit, zeile: z, kuerzel });
      setWartet(Warteschlange.lesen().length);
      return melden({ art: "ok", text: `${z.titel}: ohne Netz gemerkt, wird nachgesendet.`, z, an });
    }
    Warteschlange.entfernen(z.schluessel, tag);
    if (f) {
      setZeilen((l) => l?.map((x) => (x.schluessel === z.schluessel ? vorher : x)));
      return melden({ art: "fehler", text: `${z.titel} nicht gespeichert: ${f}`, z, an });
    }
    melden({ art: "ok", text: an ? `${z.titel} erledigt.` : `${z.titel} wieder offen.`, z, an });
    spaeterNachladen();
  }

  /** Sammel-Häkchen einer Gruppe: alle offenen Zeilen abhaken bzw. alle zurücknehmen, jede in ihrer eigenen Tabelle. */
  async function sammelAbhaken(b: Buendel, an: boolean) {
    const ziel = b.zeilen.filter((z) => abhakbar(z) && istErledigt(z) !== an);
    if (!ziel.length) return;
    if (an && !kuerzel) return melden({ art: "fehler", text: KUERZEL_FEHLT, b, an });
    const zeit = new Date().toISOString();
    const schluessel = new Set(ziel.map((z) => z.schluessel));
    ziel.forEach((z) => laeuft.current.add(z.schluessel));
    setZeilen((l) => l?.map((x) => (schluessel.has(x.schluessel) ? { ...x, status: an ? "erledigt" : "offen", erledigt_am: an ? zeit : (null as unknown as string) } : x)));
    const fehlerListe: string[] = [];
    let gemerkt = 0;
    for (const z of ziel) {
      const f = await speichern(z, tag, an, zeit, kuerzel);
      laeuft.current.delete(z.schluessel);
      merkeGespeichert(z.schluessel);
      if (Warteschlange.istVerbindungsfehler(f)) {
        Warteschlange.merken({ schluessel: z.schluessel, tag, an, zeit, zeile: z, kuerzel });
        gemerkt++;
        continue;
      }
      Warteschlange.entfernen(z.schluessel, tag);
      if (f) {
        fehlerListe.push(`${anlassVon(z)}: ${f}`);
        setZeilen((l) => l?.map((x) => (x.schluessel === z.schluessel ? z : x)));
      }
    }
    setWartet(Warteschlange.lesen().length);
    if (fehlerListe.length) return melden({ art: "fehler", text: `${b.titel} nicht ganz gespeichert: ${fehlerListe.join("; ")}`, b, an });
    if (gemerkt) return melden({ art: "ok", text: `${b.titel}: ohne Netz gemerkt, wird nachgesendet.`, b, an });
    melden({ art: "ok", text: an ? `${b.titel} für ${ziel.length} ${ziel.length === 1 ? "Position" : "Positionen"} erledigt.` : `${b.titel} wieder offen.`, b, an });
    spaeterNachladen();
  }

  /** Produktion als dringend markieren oder die Markierung wegnehmen; bei einer Gruppe alle Zeilen auf einmal. */
  async function dringendSetzen(titel: string, zeilen: TagesZeile[], an: boolean) {
    const schluessel = zeilen.map((z) => z.schluessel);
    const anzeigen = (ein: boolean) =>
      setDringend((alt) => {
        const neu = new Set(alt);
        for (const s of schluessel) if (ein) neu.add(s); else neu.delete(s);
        return neu;
      });
    anzeigen(an);
    const r = an
      ? await supabase.from("tagesliste_dringend").upsert(schluessel.map((s) => ({ schluessel: s })), { ignoreDuplicates: true })
      : await supabase.from("tagesliste_dringend").delete().in("schluessel", schluessel);
    if (r.error) {
      anzeigen(!an);
      return melden({ art: "fehler", text: `${titel} nicht markiert: ${fehlerText(r.error)}`, an: false });
    }
    melden({ art: "ok", text: an ? `${titel} ist als dringend markiert.` : `${titel} ist nicht mehr dringend.`, an: false });
    void laden(aktuellerTag.current, true);
  }

  function tagWaehlen(neu: string) {
    if (neu !== tag) {
      setZeilen(undefined);
      setSummen(new Map());
      setZuteilung(new Map());
      setPersonen([]);
      setDringend(new Set());
    }
    setTag(neu);
    window.history.replaceState(null, "", neu === heute ? "/heute/" : tageslisteHref(neu));
  }

  function drucken() {
    const alt = document.title;
    document.title = `${druckTitel(tag)}${postenTitel(posten)}${person ? ` · ${person}` : ""}`;
    window.addEventListener("afterprint", () => (document.title = alt), { once: true });
    window.print();
  }

  // Posten-Filter: nur die Anzeige, Häkchen und Laden bleiben gleich.
  // Zuteilung des Tages vor «zuständig»; mit gewählter Person nur deren Zeilen (ihr Zettel).
  const sicht = useMemo(() => (zeilen ? nachPosten(nurPerson(dringendAnwenden(zuteilungAnwenden(zeilen, zuteilung), dringend), person, zuteilung), posten, patisserie) : undefined), [zeilen, zuteilung, dringend, person, posten, patisserie]);
  const gruppen = useMemo(() => gruppieren(sicht ?? [], nach), [sicht, nach]);
  const s = stand(sicht ?? []);
  const anzahlDringend = (sicht ?? []).filter(istDringend).length;
  const qr = useMemo(() => (typeof window === "undefined" ? null : qrMatrix(tageslisteHref(tag, window.location.origin))), [tag]);
  const morgen = plusTage(heute, 1);
  const bis = bisTag(tag);
  const naechste = naechsteTage(heute, 4);
  const tagOptionen = [{ value: heute, label: "Heute" }, ...naechste.map((t) => ({ value: t, label: tagKurz(t) }))];
  if (!tagOptionen.some((o) => o.value === tag)) tagOptionen.push({ value: tag, label: tagKurz(tag) });

  /** Sprung zum Rezept (nur am Bildschirm); fehlt das Rezept, kein Knopf. */
  function rezeptKnopf(key: string, titel: string, slug: string | null) {
    if (!slug) return null;
    return (
      <a key={`rezept-${key}`} className="pl-pass__rezept pl-print-hide" href={heuteRezeptHref(slug, tag)} aria-label={`Rezept ${titel}`}>
        Rezept
      </a>
    );
  }

  /** Eine Aufgabe zum Abhaken; in der Gruppe steht vorne der Anlass und rechts die Menge (der Produktname steht im Kopf). */
  function zeile(z: TagesZeile, imBuendel: boolean) {
    const fertig = istErledigt(z);
    const hinweis = statusText(z.status);
    const text = (
      <span className="pl-pass__text">
        <span className="pl-pass__name">{imBuendel ? anlassVon(z) : z.titel}</span>
        <span className="pl-pass__lager">
          {istDringend(z) ? <StatusPill status="dringend">Dringend</StatusPill> : null}
          {faelligText(z, tag) ? <span>{faelligText(z, tag)}</span> : null}
          {imBuendel || !z.detail ? null : mengeVorne(z) ? <span><b>{mengeVon(z)}</b>{bezugVon(z) ? ` · ${bezugVon(z)}` : ""}</span> : <span>{z.detail}</span>}
          {nach === "bereich" && z.zustaendig ? <span>Verantwortlich: {z.zustaendig}</span> : null}
          {z.aktiv_min !== null ? <span>{formatMinuten(Number(z.aktiv_min))}</span> : null}
          {hinweis ? <StatusPill status="warn">{hinweis}</StatusPill> : null}
        </span>
        {z.herleitung?.startsWith("Annahme") ? (
          <span className="pl-small pl-assumed" title={z.herleitung}>{z.herleitung}</span>
        ) : null}
      </span>
    );
    return (
      <div key={z.schluessel} className={fertig ? "pl-pass pl-pass--erledigt" : istDringend(z) ? "pl-pass pl-pass--dringend" : hinweis ? "pl-pass pl-pass--warn" : "pl-pass"} title={z.herleitung ?? undefined}>
        {abhakbar(z) ? (
          <div className="pl-pass__haken">
            <label className="pl-pass__kaestchen">
                <input type="checkbox" checked={fertig} onChange={(e) => abhaken(z, e.target.checked)} aria-label={fertig ? `${z.titel}: zurücknehmen` : `${z.titel}: abhaken`} />
            </label>
            {text}
            {imBuendel ? <span className="pl-pass__menge">{mengeVon(z)}</span> : null}
          </div>
        ) : (
          <div className="pl-pass__haken">
            <input type="checkbox" checked={fertig} disabled aria-label={`${z.titel}: erledigt sich über die Seite`} />
            {text}
            {imBuendel ? <span className="pl-pass__menge">{mengeVon(z)}</span> : null}
          </div>
        )}
        <PassAktionen titel={imBuendel ? `${z.titel}, ${anlassVon(z)}` : z.titel}>
          {planen && markierbar(z) && !fertig ? (
            <button type="button" className="pl-pass__rezept" onClick={() => void dringendSetzen(imBuendel ? `${z.titel}, ${anlassVon(z)}` : z.titel, [z], !z.dringend)} aria-label={`${imBuendel ? `${z.titel}, ${anlassVon(z)}` : z.titel} ${z.dringend ? "nicht mehr als dringend markieren" : "als dringend markieren"}`}>
              {z.dringend ? "Nicht dringend" : "Dringend"}
            </button>
          ) : null}
          {planen ? (
            <button type="button" className="pl-pass__rezept" onClick={() => setZuteilen({ titel: imBuendel ? `${z.titel}, ${anlassVon(z)}` : z.titel, zeilen: [z], aktuell: zuteilung.get(z.schluessel)?.name ?? null })} aria-label={`${imBuendel ? `${z.titel}, ${anlassVon(z)}` : z.titel} zuteilen`}>
              {zuteilung.get(z.schluessel)?.name ?? "Zuteilen"}
            </button>
          ) : null}
          {planen && verschiebbar(z) ? (
            <button type="button" className="pl-pass__rezept" onClick={() => setVerschieben({ titel: z.titel, zeilen: [z] })} aria-label={`${imBuendel ? `${z.titel}, ${anlassVon(z)}` : z.titel} auf einen späteren Tag verschieben`}>
              Verschieben
            </button>
          ) : null}
          {planen && herkunftVon(z) ? (
            <button type="button" className="pl-pass__rezept" onClick={() => setEinplanen({ z, h: herkunftVon(z)! })} aria-label={`${z.titel} auf einen Tag einplanen`}>
              Einplanen
            </button>
          ) : null}
          {!imBuendel ? rezeptKnopf(z.komponente_id, z.titel, rezeptSlugVon(z, rezeptSlugs)) : null}
          {z.link ? <a className="pl-pass__rezept" href={zielVon(z) ?? undefined}>{z.link.startsWith("/kueche/") ? "Im Küchenpass" : "Öffnen"}</a> : null}
        </PassAktionen>
      </div>
    );
  }

  /** Dasselbe Produkt für mehrere Anlässe: Kopf mit Name, Total und Sammel-Häkchen, darunter eingerückt je Anlass eine Zeile. */
  function gruppe(b: Buendel) {
    const kopf = buendelKopf(b, summen);
    const s = sammelHaken(b);
    const offen = b.zeilen.filter((z) => markierbar(z) && !istErledigt(z));
    const alleDringend = offen.length > 0 && offen.every(istDringend);
    const inhalt = (
      <>
        <span className="pl-pass__text">
          <span className="pl-pass__name">{b.titel}</span>
          <span className="pl-pass__lager">
            {offen.some(istDringend) ? <StatusPill status="dringend">Dringend</StatusPill> : null}
            <span>{kopf.anzahl}</span>
            <span>{s.erledigt} von {s.total} erledigt</span>
          </span>
        </span>
        <span className="pl-pass-gruppe__total" title={kopf.herleitung ?? undefined}>
          <span className="pl-pass__lager">Total produzieren</span>
          <span className="pl-pass__menge">{kopf.total}</span>
        </span>
      </>
    );
    return (
      <div key={b.schluessel} role="group" aria-label={`${b.titel}: ${kopf.anzahl}, total ${kopf.total}`} className={s.erledigt === s.total ? "pl-pass-gruppe pl-pass-gruppe--erledigt" : "pl-pass-gruppe"}>
        {s.zeilen.length ? (
          <div className="pl-pass-gruppe__kopf">
            <label className="pl-pass__kaestchen">
              <input
                type="checkbox"
                checked={!s.an}
                ref={(el) => {
                  if (el) el.indeterminate = s.teilweise;
                }}
                onChange={() => sammelAbhaken(b, s.an)}
                aria-label={s.an ? `${b.titel} für alle Anlässe abhaken` : `${b.titel} für alle Anlässe zurücknehmen`}
              />
            </label>
            {inhalt}
            {rezeptKnopf(b.schluessel, b.titel, rezeptSlugVon(b.zeilen[0], rezeptSlugs))}
          </div>
        ) : (
          <div className="pl-pass-gruppe__kopf">
            {inhalt}
            {rezeptKnopf(b.schluessel, b.titel, rezeptSlugVon(b.zeilen[0], rezeptSlugs))}
          </div>
        )}
        {planen ? (
          <div className="pl-actions pl-pass-gruppe__aktionen pl-print-hide">
            {offen.length ? (
              <Button onClick={() => void dringendSetzen(b.titel, offen, !alleDringend)} ariaLabel={`${b.titel} für alle offenen Anlässe ${alleDringend ? "nicht mehr als dringend markieren" : "als dringend markieren"}`}>
                {alleDringend ? "Alle nicht dringend" : "Alle dringend"}
              </Button>
            ) : null}
            <Button onClick={() => setZuteilen({ titel: b.titel, zeilen: b.zeilen, aktuell: null })} ariaLabel={`${b.titel} für alle Anlässe zuteilen`}>
              Alle zuteilen
            </Button>
            {b.zeilen.filter(verschiebbar).length > 1 ? (
              <Button onClick={() => setVerschieben({ titel: b.titel, zeilen: b.zeilen.filter(verschiebbar) })} ariaLabel={`${b.titel} für alle offenen Anlässe verschieben`}>
                Alle verschieben
              </Button>
            ) : null}
          </div>
        ) : null}
        {b.zeilen.map((z) => zeile(z, true))}
      </div>
    );
  }

  return (
    <>
      <header className={druckListen ? "pl-head pl-print-hide" : "pl-head"}>
        <div>
          <div className="pl-crumb">Produktion Hünenberg · Tagesliste</div>
          <h1 className="pl-h1">{tag === heute ? "Heute" : tag === morgen ? "Morgen" : "Tagesliste"}, {formatDatum(tag)}{bis !== tag ? ` bis ${formatDatum(bis)}` : ""}{postenTitel(posten)}</h1>
          <Seitenzweck seite="/heute/" />
          {bis !== tag ? <div className="pl-sub">Freitag: mit Samstag und Sonntag, weil am Wochenende normalerweise nicht produziert wird.</div> : null}
          {istWochenendtag(tag) ? <div className="pl-sub">Wochenendeinsatz: was am Freitag schon erledigt wurde, steht nicht mehr auf der Liste.</div> : null}
          <div className="pl-sub pl-print-only">Abhaken mit Kürzel und Zeit. Massgebend ist die Liste im Planer (QR-Code).</div>
        </div>
        {qr ? (
          <div className="pl-print-only">
            <QrBild matrix={qr} label="Liste im Planer" />
          </div>
        ) : null}
        <div className="pl-actions pl-actions--unten pl-print-hide">
          <Button variant="primary" icon="plus" onClick={() => setProduktEinplanen(true)}>Produkt einplanen</Button>
          <Button href={`/heute/besetzung/?tag=${tag}`}>Besetzung</Button>
          <Button href="/heute/routinen/">Routinen</Button>
          <Button href="/einkauf/morgen/">Einkauf morgen</Button>
          <Button icon="print" onClick={drucken} disabled={!zeilen}>Drucken / PDF</Button>
          <Button icon="print" onClick={() => setMehrere(true)}>Mehrere Tage drucken</Button>
        </div>
      </header>

      <div className="pl-filter pl-print-hide">
        <SegmentedControl label="Tag" value={tag} onChange={tagWaehlen} options={tagOptionen} />
        <div className="pl-filter__zeile">
        <TextField
          id="heute-tag"
          type="date"
          label="Anderer Tag"
          value={tag}
          onChange={(e) => {
            const v = (e as { target: HTMLInputElement }).target.value;
            if (tagLesen(v, "") === v) tagWaehlen(v);
          }}
        />
        <KuerzelFeld id="heute-kuerzel" wert={kuerzel} onChange={(k) => { setKuerzel(k); kuerzelMerken(k, heute); }} />
        <SegmentedControl
          label="Gruppieren"
          value={nach}
          onChange={(v) => {
            const g: Gruppierung = v === "bereich" ? "bereich" : "person";
            setNach(g);
            try {
              window.localStorage.setItem(GRUPPIERUNG_SPEICHER, g);
            } catch {
              // Ohne Speicher gilt die Wahl bis zum Neuladen.
            }
          }}
          options={[{ value: "person", label: "Nach Person" }, { value: "bereich", label: "Nach Bereich" }]}
        />
        {pat.zeigen ? <SegmentedControl
          label="Posten"
          value={posten}
          onChange={(v) => {
            const p = postenLesen(v);
            setPosten(p);
            try {
              window.localStorage.setItem(POSTEN_SPEICHER, p);
            } catch {
              // Ohne Speicher gilt die Wahl bis zum Neuladen.
            }
          }}
          options={POSTEN_OPTIONEN}
        /> : null}
        {zuteilung.size || person ? (
          <Select
            id="heute-person"
            label="Person"
            value={person}
            onChange={(v) => {
              setPerson(v);
              try {
                window.localStorage.setItem(PERSON_SPEICHER, v);
              } catch {
                // Ohne Speicher gilt die Wahl bis zum Neuladen.
              }
            }}
            options={[{ value: "", label: "Alle Personen" }, ...[...new Set([...zuteilung.values()].map((x) => x.name)), person].filter(Boolean).filter((n, i, a) => a.indexOf(n) === i).sort((a, b) => a.localeCompare(b, "de-CH")).map((n) => ({ value: n, label: n }))]}
            hint="Nur die Zeilen, die dieser Person zugeteilt sind, z. B. als Zettel zum Drucken."
          />
        ) : null}
        </div>
      </div>

      {personen.length ? <Tagesbesetzung personen={personen} tag={tag} /> : null}

      <KontrolleKurz aktiv={tag === heute} />
      <EmpfangMeldungen aktiv={tag === heute} />
      <ZuDrucken aktiv={tag === heute} onMeldung={(text, art) => melden({ art, text, an: false })} />
      <MeineAufgaben tag={tag} heute={heute} kuerzel={kuerzel} onMeldung={(text, art) => melden({ art, text, an: false })} />

      <DruckZustand />
      {wartet > 0 ? (
        <div className="pl-print-hide">
          <Notice role="status" title="Ohne Netz">{`${wartet} ${wartet === 1 ? "Häkchen ist" : "Häkchen sind"} auf diesem Gerät gemerkt und ${wartet === 1 ? "wird" : "werden"} nachgesendet, sobald das Netz zurück ist.`}</Notice>
        </div>
      ) : null}
      {fehler ? <Notice role="alert" title="Tagesliste nicht geladen">{fehler}</Notice> : null}
      {zeilen === undefined && !fehler ? <Skeleton variant="zeile" label="Tagesliste wird geladen" /> : null}
      {zeilen && !pat.zeigen ? <PatisserieHinweis anzahl={zeilen.filter((z) => istPatisserie(z, patisserie)).length} /> : null}
      {sicht && !sicht.length ? <p className="pl-muted" role="status">Für {formatDatum(tag)} steht {posten === "alle" ? "" : `für ${posten === "patisserie" ? "die Patisserie" : "die Küche"} `}nichts an.</p> : null}

      {sicht?.length ? (
        <>
          <div className="pl-list-row pl-print-hide">
            <span className="pl-lead pl-mono">{formatZahl(s.erledigt)} / {formatZahl(s.total)}</span>
            {anzahlDringend ? <StatusPill status="dringend">{`${formatZahl(anzahlDringend)} dringend`}</StatusPill> : null}
            <span className="pl-progress" role="progressbar" aria-label="Tagesliste erledigt" aria-valuemin={0} aria-valuemax={s.total} aria-valuenow={s.erledigt}>
              <span className="pl-progress__bar" style={{ width: `${s.total ? (s.erledigt / s.total) * 100 : 0}%` }} />
            </span>
          </div>

          {/* Bildschirm: abhaken wie im Küchenpass */}
          <div className="pl-abschnitte pl-print-hide">
            {gruppen.map((g) => (
              <section key={g.titel}>
                <h2 className="pl-section-title">{g.titel}<span className="pl-section-title__zahl">{stand(g.zeilen).erledigt} von {g.zeilen.length}</span></h2>
                {buendeln(g.zeilen).map((b) =>
                  b.zeilen.length === 1 ? (
                    zeile(b.zeilen[0], false)
                  ) : (
                    gruppe(b)
                  ),
                )}
              </section>
            ))}
            <p className="pl-small">
              Produktion: dasselbe Häkchen wie im Küchenpass; «eingeplant» erfasst beim Abhaken die Menge als Teilmenge. Temperaturen, Etiketten, Packen und Entsorgen sind erledigt, sobald sie auf ihrer Seite erfasst sind.
              Auftauen und «Aus dem Lager» stehen auf der Packliste des Anlasses.
              Ohne zuständige Person steht die Rolle mit der meisten Zeit im Rezept.
            </p>
          </div>

          {/* Druck: A4 mit Kästchen, Kürzel und Zeit */}
          {!druckListen ? <DruckTag tag={tag} zeilen={sicht} summen={summen} nach={nach} heute={heute} /> : null}
        </>
      ) : null}

      {druckListen
        ? druckListen.map((d, i) => <DruckTag key={d.tag} tag={d.tag} zeilen={nachPosten(d.zeilen, posten, patisserie)} summen={d.summen} nach={nach} heute={heute} titelZusatz={postenTitel(posten)} mitTitel umbruch={i > 0} />)
        : null}

      <HeuteSpaeter tag={tag} posten={posten} bereit={!!zeilen} />

      {mehrere ? (
        <MehrereDialog
          von={tag}
          onClose={() => setMehrere(false)}
          onGeladen={(listen) => {
            setMehrere(false);
            setDruckListen(listen);
          }}
        />
      ) : null}

      {einplanen ? (
        <EinplanenDialog
          key={einplanen.z.schluessel}
          herkunft={einplanen.h}
          komponenteId={einplanen.z.komponente_id}
          komponente={einplanen.z.titel}
          einheit={einplanen.z.einheit}
          zeileMenge={mengeVon(einplanen.z)}
          onClose={() => setEinplanen(null)}
          onGeaendert={() => void laden(tag, true)}
        />
      ) : null}

      {produktEinplanen ? (
        <LagerDialog
          zeile={null}
          tag={tag}
          onClose={() => setProduktEinplanen(false)}
          onGespeichert={(text) => {
            setProduktEinplanen(false);
            melden({ art: "ok", text, an: false });
            void laden(tag, true);
          }}
        />
      ) : null}

      {zuteilen ? (
        <ZuteilenDialog
          key={zuteilen.zeilen.map((z) => z.schluessel).join(",")}
          tag={tag}
          titel={zuteilen.titel}
          zeilen={zuteilen.zeilen}
          aktuell={zuteilen.aktuell}
          mitarbeiter={mitarbeiter}
          personen={personen}
          onClose={() => setZuteilen(null)}
          onZugeteilt={(text) => {
            melden({ art: "ok", text, an: false });
            void laden(tag, true);
          }}
        />
      ) : null}

      {verschieben ? (
        <VerschiebenDialog
          key={verschieben.zeilen.map((z) => z.schluessel).join(",")}
          titel={verschieben.titel}
          zeilen={verschieben.zeilen}
          onClose={() => setVerschieben(null)}
          onVerschoben={(text) => {
            melden({ art: "ok", text, an: false });
            void laden(tag, true);
          }}
        />
      ) : null}

      <Meldezeile
        tone={melde?.art === "fehler" ? "fehler" : "status"}
        actionLabel={melde?.z || melde?.b ? (melde.art === "fehler" ? "Nochmals versuchen" : "Rückgängig") : undefined}
        onAction={() => {
          const an = melde?.art === "fehler" ? melde.an : !melde?.an;
          if (melde?.z) void abhaken(melde.z, an);
          else if (melde?.b) void sammelAbhaken(melde.b, an);
        }}
        onClose={() => melden(null)}
      >
        {melde?.text}
      </Meldezeile>
    </>
  );
}

/** Eine Tagesliste auf A4: Kästchen, Kürzel und Zeit; beim Druck mehrerer Tage mit eigenem Titel und QR-Code, je Tag eine neue Seite. */
function DruckTag({ tag, zeilen, summen, nach, heute, titelZusatz = "", mitTitel = false, umbruch = false }: { tag: string; zeilen: TagesZeile[]; summen: Map<string, BuendelSumme>; nach: Gruppierung; heute: string; titelZusatz?: string; mitTitel?: boolean; umbruch?: boolean }) {
  const gruppen = gruppieren(zeilen, nach);
  const s = stand(zeilen);
  const bis = bisTag(tag);
  const qr = useMemo(() => (mitTitel && typeof window !== "undefined" ? qrMatrix(tageslisteHref(tag, window.location.origin)) : null), [mitTitel, tag]);
  return (
    <div className={umbruch ? "pl-print-only pl-print-umbruch" : "pl-print-only"}>
      {mitTitel ? (
        <header className="pl-head">
          <div>
            <div className="pl-crumb">Produktion Hünenberg · Tagesliste</div>
            <h1 className="pl-h1">Tagesliste {tagKurz(tag)}{bis !== tag ? ` bis ${tagKurz(bis)}` : ""}{titelZusatz}</h1>
            <div className="pl-sub">Abhaken mit Kürzel und Zeit. Massgebend ist die Liste im Planer (QR-Code).</div>
          </div>
          {qr ? <QrBild matrix={qr} label="Liste im Planer" /> : null}
        </header>
      ) : null}
      {!zeilen.length ? <p className="pl-muted">Für {formatDatum(tag)} steht nichts an.</p> : null}
      {gruppen.map((g) => (
        <section key={g.titel}>
          <h2 className="pl-section-title">{g.titel}</h2>
          <DataTable
            columns={[
              { key: "haken", label: "✓" },
              { key: "titel", label: "Aufgabe" },
              { key: "detail", label: "Menge / Bezug" },
              { key: "zeit", label: "Zeit", numeric: true },
              { key: "kuerzel", label: "Kürzel" },
              { key: "um", label: "Uhrzeit" },
            ]}
            rows={buendeln(g.zeilen).flatMap((b) => {
              const imBuendel = b.zeilen.length > 1;
              const zeilenDruck = b.zeilen.map((z) => {
                const name = `${imBuendel ? "↳ " : ""}${istDringend(z) ? "DRINGEND: " : ""}${imBuendel ? anlassVon(z) : z.titel}`;
                return {
                  id: z.schluessel,
                  haken: istErledigt(z) ? "☑" : "☐",
                  titel: statusText(z.status) ? `${name} (${statusText(z.status)})` : name,
                  detail: [faelligText(z, tag), imBuendel ? mengeVon(z) : z.detail, nach === "bereich" && z.zustaendig ? `Verantwortlich: ${z.zustaendig}` : null].filter(Boolean).join(" · "),
                  zeit: z.aktiv_min !== null ? formatMinuten(Number(z.aktiv_min)) : "",
                  kuerzel: "",
                  um: "",
                };
              });
              if (!imBuendel) return zeilenDruck;
              const kopf = buendelKopf(b, summen);
              return [{ id: `${b.schluessel}|kopf`, haken: "", titel: b.titel.toUpperCase(), detail: `Total ${kopf.total} · ${kopf.anzahl}`, zeit: "", kuerzel: "", um: "" }, ...zeilenDruck];
            })}
          />
        </section>
      ))}
      <p className="pl-small">Gedruckt {formatDatum(heute)} · Stand {formatZahl(s.erledigt)} von {formatZahl(s.total)} erledigt</p>
    </div>
  );
}

/** Listen für mehrere Tage laden (Produktionstage Mo–Fr, der Freitag enthält das Wochenende; auf Wunsch Samstag und Sonntag einzeln) und dann drucken. */
function MehrereDialog({ von: start, onClose, onGeladen }: { von: string; onClose: () => void; onGeladen: (listen: { tag: string; zeilen: TagesZeile[]; summen: Map<string, BuendelSumme> }[]) => void }) {
  const [offen, setOffen] = useState(true);
  const [von, setVon] = useState(start);
  const [bis, setBis] = useState(() => (istWochenendtag(start) ? sonntagAb(start) : freitagAb(start)));
  const [mitWochenende, setMitWochenende] = useState(() => istWochenendtag(start));
  const [fehler, setFehler] = useState<string | null>(null);
  const [laedt, setLaedt] = useState(false);
  const tage = druckTage(von, bis, mitWochenende);

  async function laden() {
    if ("fehler" in tage) return setFehler(tage.fehler);
    setLaedt(true);
    setFehler(null);
    const r = await Promise.all(tage.map(heuteLaden));
    setLaedt(false);
    const f = r.find((x) => x.error);
    if (f?.error) return setFehler(fehlerText(f.error));
    onGeladen(tage.map((t, i) => ({ tag: t, zeilen: dringendAnwenden(zuteilungAnwenden(r[i].data ?? [], r[i].zuteilung), r[i].dringend), summen: r[i].summen })));
  }

  return (
    <Dialog
      open={offen}
      id="mehrere-tage"
      title="Mehrere Tage drucken"
      meta={mitWochenende ? "Je Tag eine Seite, auch Samstag und Sonntag" : "Je Tag eine Seite; der Freitag enthält das Wochenende"}
      onClose={onClose}
      onCancel={(e) => laedt && e.preventDefault()}
      actions={
        <>
          <Button onClick={() => setOffen(false)} disabled={laedt}>Abbrechen</Button>
          <Button variant="primary" icon="print" onClick={laden} disabled={laedt || "fehler" in tage}>{laedt ? "Wird geladen …" : "Drucken / PDF"}</Button>
        </>
      }
    >
      {fehler ? <Notice role="alert" title="Nicht geladen">{fehler}</Notice> : null}
      <div className="pl-grid-2">
        <TextField id="mt-von" type="date" label="Von" value={von} onChange={(e) => setVon((e as { target: HTMLInputElement }).target.value)} required />
        <TextField id="mt-bis" type="date" label="Bis" value={bis} onChange={(e) => setBis((e as { target: HTMLInputElement }).target.value)} required />
      </div>
      <Checkbox label="Samstag und Sonntag je als eigene Liste (Wochenendeinsatz)" checked={mitWochenende} onChange={(e) => setMitWochenende((e as { target: HTMLInputElement }).target.checked)} />
      <p className="pl-small" role="status">{"fehler" in tage ? tage.fehler : `${tage.length} ${tage.length === 1 ? "Liste" : "Listen"}: ${tage.map(tagKurz).join(", ")}`}</p>
    </Dialog>
  );
}

/** Wer an dem Tag da ist und wie viel zugeteilt ist, zugeklappt auf eine Zeile (die Aufgaben kommen zuerst, 22.12.2026); zu viel ist nur ein Hinweis (info). Zeit aus Rezept bzw. Routine. */
function Tagesbesetzung({ personen, tag }: { personen: PersonTag[]; tag: string }) {
  return (
    <details className="pl-details pl-print-hide">
      <summary>Besetzung {formatDatum(tag)} · {personen.length} {personen.length === 1 ? "Person" : "Personen"}</summary>
      <DataTable
        columns={[
          { key: "name", label: "Person", subKey: "unter" },
          { key: "stand", label: "Zugeteilt" },
          { key: "hinweis", label: "Hinweis", render: (row) => (row.hinweis ? <StatusPill status="info">{row.hinweis as string}</StatusPill> : null) },
          { key: "herleitung", label: "Herleitung", detail: true, render: (row) => <span className="pl-small">{row.herleitung as string}</span> },
        ]}
        rows={personen.map((p) => ({
          id: p.mitarbeiter_id,
          name: p.name,
          unter: [p.posten, p.art === "freelancer" ? "Freelancer" : null].filter(Boolean).join(" · "),
          stand: personText(p),
          hinweis: p.hinweis,
          herleitung: p.herleitung,
        }))}
      />
      <p className="pl-small">Zeiten pro Aufgabe kommen aus dem Rezept oder der Routine und sind oft noch geschätzt.</p>
    </details>
  );
}
