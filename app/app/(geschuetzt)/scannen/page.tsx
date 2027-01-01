"use client";

import { tonVon } from "@/lib/farbe";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button, Card, DataTable, Dialog, EmptyState, Notice, ScanFlaeche, SegmentedControl, Select, Skeleton, StatusPill, TextField } from "@/lib/planer";
import { supabase } from "@/lib/supabase";
import TransportMessen from "@/components/TransportMessen";
import { useLagerorte } from "@/components/useLagerorte";
import { lagerortOptionen } from "@/lib/lagerort";
import PackStand from "@/components/packen/PackStand";
import GepacktHinweis from "@/components/packen/GepacktHinweis";
import { packbar, type PackAntwort } from "@/lib/packen-ohne-scan";
import { stichprobeOffen, type Stichprobe } from "@/lib/transport";
import { alleSeiten } from "@/lib/seiten";
import { useStufe } from "@/components/Anmeldung";
import { etikettenText, kurzText, loeschErgebnis, LOESCH_GRUND, proProdukt, vormerken, type Vorgemerkt } from "@/lib/etiketten-loeschen";
import { fehlerArt, fehlerText } from "@/lib/fehler";
import { formatDatum, formatMengeLesbar, formatZahl } from "@/lib/format";
import {
  abteilungen, fortschrittBreite, fortschrittText, gewichtTraeger, istTraeger, kannMischenWaehlen, kisteTitel, kistenZustand, ladeInhalt, offenKurz, positionText, positionZuProdukt,
  auswahlAus, auswahlZusatz, rueckschubStand, rueckschubText, serviceLabel, standText, startService, type AuswahlService,
  type Fortschritt, type Lade, type Position, type RueckPosition, type ScanAntwort, type Zeile,
  begriff,
} from "@/lib/packliste";
import { nachschlagenPfad, scanCodeLesen } from "@/lib/scan-code";
import { kameraFehler, kameraStarten, signal, type Kamera } from "@/lib/scan-kamera";
import {
  beutelVorpruefen, istWiederholung, kisteVorpruefen, kistenOffen, nachgesendet, offeneLesen, offenLoeschen, offenSpeichern, wartetText,
  type KistenStufe, type OffenerScan, type ScanInhalt, type ScanStufe, type Vorrat,
} from "@/lib/scan-offline";

type Spiel = AuswahlService;
type Gebinde = { id: string; name: string; art: string };
type Modus = ScanStufe | "aufladen" | "rueckschub" | "etiketten" | "nachschlagen";
type KisteStand = { code: string; laufnummer: number; produkt?: string | null };
type Ergebnis = ScanAntwort & { seriennummer?: string; kisten_gescannt?: number; kisten_total?: number; kiste?: KisteStand | null };

const STUFEN: { modus: Modus; titel: string; text: string }[] = [
  { modus: "packen", titel: "Packen", text: "Packliste abarbeiten: antippen, was gepackt ist; Kisten und Beutel bucht der Planer" },
  { modus: "aufladen", titel: "Aufladen", text: "Kisten auf Rollwagen oder Palette laden, Palette einrollen; mit Gesamtgewicht" },
  { modus: "verladen", titel: "Verladen", text: "Kisten, Rollwagen und Paletten beim Beladen scannen (ein Scan nimmt alles darauf mit)" },
  { modus: "kontrolle", titel: "Kontrolle", text: "Sicherheitskontrolle (z.B. WEF): jede Kiste einzeln scannen, wenn sie geröntgt ist" },
  { modus: "angekommen", titel: "Angekommen", text: "Kisten, Rollwagen und Paletten am Anlassort scannen" },
  { modus: "rueckschub", titel: "Rückschub", text: "Nach dem Anlass: Beutel zurück ins Lager scannen, Restmengen erfassen" },
  { modus: "etiketten", titel: "Etiketten löschen", text: "Zu viel gedruckte Etiketten von nicht produzierten Beuteln scannen und ausbuchen" },
  { modus: "nachschlagen", titel: "Nachschlagen", text: "Angaben zu einem Beutel oder einer Kiste" },
];
const TON: Record<string, "ok" | "warn" | "fehler"> = { gruen: "ok", gelb: "warn", rot: "fehler" };
const wert = (e: unknown) => (e as { target: HTMLInputElement }).target.value;
/** Meldung zur vorigen Kiste oder Palette, die beim Anlegen einer neuen voll wurde (nur wenn ein Etikett gedruckt wird). */
const vorigeText = (v: { farbe?: string; meldung?: string } | null | undefined) => (v?.farbe === "gruen" && v.meldung ? `${v.meldung} ` : "");

type Stand = { vorrat: Vorrat; zeilen: Zeile[]; positionen: Position[]; fortschritt: Fortschritt | null; lade: Lade[] };

/** Packliste (auch als Einkaufsliste) und Lagerbestand des Spiels, wie sie die vorläufige Prüfung ohne Netz braucht. */
async function vorratLaden(service: string): Promise<Stand> {
  const [kisten, zeilen, beutel, positionen, fortschritt, ladeRoh, dienst] = await Promise.all([
    supabase.from("etikett_kiste").select("code, laufnummer, zustand, produkt_id, produkt, beutel, gebinde_art, traeger, auf_traeger_code, beipack_zu_code, gemischt").eq("service_id", service).order("laufnummer"),
    supabase.from("packliste").select("*").eq("service_id", service).order("produkt").order("produkt_id").order("einheit"),
    alleSeiten<{
      seriennummer: string; zustand: string; verbrauchen_bis_neu: string | null; kiste: { code: string } | null;
      charge: { id: string; produkt_id: string; verbrauchen_bis: string | null; produziert_am: string | null; anlass_id: string | null; produkt: { name: string } | null } | null;
    }>((von, bis) =>
      supabase.from("lagereinheit").select("seriennummer, zustand, verbrauchen_bis_neu, kiste(code), charge(id, produkt_id, verbrauchen_bis, produziert_am, anlass_id, produkt(name))").in("zustand", ["im_lager", "in_kiste"]).order("seriennummer").range(von, bis) as never,
    ),
    supabase.from("packliste_position").select("*").eq("service_id", service).order("abteilung_sortierung").order("name"),
    supabase.from("packliste_fortschritt").select("*").eq("service_id", service).maybeSingle(),
    supabase.from("ladeliste").select("*").eq("service_id", service).order("laufnummer"),
    // Datum und Anlass des Services für die FIFO-Warnung ohne Netz. Fehlt es, warnt die Seite ohne Netz gegen heute.
    supabase.from("service").select("datum, anlass_id").eq("id", service).maybeSingle(),
  ]);
  if (kisten.error || zeilen.error) throw kisten.error ?? zeilen.error;
  // Eine Palette kann zu einem anderen Service desselben Anlasses gehören: sie trotzdem zeigen, samt Gewicht.
  let lade: Lade[] = ladeRoh.error ? [] : (ladeRoh.data ?? []);
  const fremd = [...new Set(lade.map((l) => l.auf_traeger_code).filter((c): c is string => !!c && !lade.some((l) => l.code === c)))];
  if (fremd.length) {
    const t = await supabase.from("ladeliste").select("*").in("code", fremd);
    if (!t.error) lade = [...lade, ...(t.data ?? [])];
  }
  const kontrolliert = new Set(lade.filter((l) => l.kontrolliert_am).map((l) => l.code));
  return {
    lade,
    zeilen: zeilen.data ?? [],
    // Ohne die Migration der Einkaufsliste bleiben Liste und Fortschritt leer; Scannen geht trotzdem.
    positionen: positionen.error ? [] : (positionen.data ?? []),
    fortschritt: fortschritt.error ? null : (fortschritt.data ?? null),
    vorrat: {
      kisten: (kisten.data ?? []).map((k) => ({
        code: k.code ?? "", laufnummer: k.laufnummer ?? 0, zustand: k.zustand ?? "", produkt_id: k.produkt_id, produkt: k.produkt, beutel: k.beutel ?? 0, gebinde_art: k.gebinde_art,
        traeger: !!k.traeger, auf_traeger: k.auf_traeger_code, beipack_zu_code: k.beipack_zu_code, kontrolliert: kontrolliert.has(k.code),
        gemischt: !!k.gemischt,
      })),
      soll: (zeilen.data ?? []).filter((z) => z.status !== "zusaetzlich" && z.produkt_id).map((z) => z.produkt_id as string),
      beutel: beutel.map((b) => ({
        seriennummer: b.seriennummer, zustand: b.zustand, kiste: b.zustand === "in_kiste" ? b.kiste?.code ?? null : null, produkt_id: b.charge?.produkt_id ?? "", produkt: b.charge?.produkt?.name ?? "[Produkt]",
        charge: b.charge?.id ?? null, bis: b.verbrauchen_bis_neu ?? b.charge?.verbrauchen_bis ?? null, produziert: b.charge?.produziert_am ?? null, anlass: b.charge?.anlass_id ?? null,
      })),
      datum: dienst.data?.datum ?? null,
      anlass: dienst.data?.anlass_id ?? null,
    },
  };
}

export default function Scannen() {
  const router = useRouter();
  const [spiele, setSpiele] = useState<Spiel[] | null>(null);
  const [gebinde, setGebinde] = useState<Gebinde[]>([]);
  const [spielId, setSpielId] = useState("");
  const [modus, setModus] = useState<Modus | null>(null);
  const [ansicht, setAnsicht] = useState<"scan" | "fehlt">("scan");
  const [stand, setStand] = useState<Stand | null>(null);
  const [fortschritte, setFortschritte] = useState<Map<string, Fortschritt>>(new Map());
  // Einkaufsliste: zuletzt gescannte Position (hervorgehoben), Filter und laufendes Abhaken.
  const [hervor, setHervor] = useState<string | null>(null);
  const [listeFilter, setListeFilter] = useState<"offen" | "alle">("offen");
  const [hakt, setHakt] = useState<string | null>(null);
  // Packen ohne Scan: letzte Antwort mit dem Ort, wo sie steht (Position oder Abteilung), eben Gepacktes und Rückfrage.
  const [gepackt, setGepackt] = useState<{ ort: string; antwort: PackAntwort } | null>(null);
  const [eben, setEben] = useState<ReadonlySet<string>>(new Set());
  const [allesFrage, setAllesFrage] = useState<{ titel: string; positionen: Position[] } | null>(null);
  // Nach dem Packen ohne Scan ist der geladene Lagerbestand für die Prüfung beim Scannen veraltet.
  const vorratAlt = useRef(false);
  // Rückschub: Liste, offene Frage bei TK-Ware (gefroren oder aufgetaut) und Eingaben der Restmengen.
  const [rueck, setRueck] = useState<RueckPosition[] | null>(null);
  const [frage, setFrage] = useState<{ seriennummer: string; hotFill: boolean } | null>(null);
  const [auftauTag, setAuftauTag] = useState("");
  const [reste, setReste] = useState<Record<string, string>>({});
  // Etiketten löschen: vorgemerkte Beutel, Rückfrage vor dem Ausbuchen, laufendes Ausbuchen.
  const [loeschListe, setLoeschListe] = useState<Vorgemerkt[]>([]);
  const [loeschFrage, setLoeschFrage] = useState(false);
  const [loescht, setLoescht] = useState(false);
  const stufe = useStufe();
  const [fehler, setFehler] = useState<string | null>(null);
  const [offen, setOffen] = useState<OffenerScan[]>([]);
  const [aktiv, setAktiv] = useState("");
  const [ergebnis, setErgebnis] = useState<Ergebnis | null>(null);
  const [kamera, setKamera] = useState<Kamera | null>(null);
  const [kameraHinweis, setKameraHinweis] = useState<string | null>(null);
  const [licht, setLicht] = useState(false);
  const [vonHand, setVonHand] = useState(false);
  const [eingabe, setEingabe] = useState("");
  const [neueKiste, setNeueKiste] = useState(false);
  // Offene Kiste, Palette oder Rollwagen ohne Scan wählen (ihr Etikett kommt erst, wenn sie voll sind).
  const [wahlOffen, setWahlOffen] = useState(false);
  // Meldung nach dem Beenden (z.B. «Kiste 3 voll: Etikett auf «Heute» unter «Zu drucken»»), auf der Startseite gezeigt.
  const [abschluss, setAbschluss] = useState<string | null>(null);
  const [gebindeWahl, setGebindeWahl] = useState("");
  // Formular F 5.4: Temperatur der zuletzt gescannten Kiste beim Verladen oder bei der Ankunft.
  const [messen, setMessen] = useState<KisteStand | null>(null);
  // Aufladen: gewählter Rollwagen oder gewählte Palette, zuletzt aufgeladene Kiste, Grund beim Öffnen einer Palette.
  const [traegerAktiv, setTraegerAktiv] = useState("");
  const [letzteKiste, setLetzteKiste] = useState<KisteStand | null>(null);
  const [oeffnenGrund, setOeffnenGrund] = useState<string | null>(null);
  // Standort (Lagerort) der aktiven Kiste, Palette oder des Rollwagens: offene Auswahl oder null.
  const [standortWahl, setStandortWahl] = useState<string | null>(null);
  const lagerorte = useLagerorte();
  const [stichproben, setStichproben] = useState<Stichprobe[]>([]);
  const videoRef = useRef<HTMLVideoElement>(null);
  const letzter = useRef<{ text: string; zeit: number } | null>(null);
  const beschaeftigt = useRef(false);
  // Der Kamera-Leser ruft immer die neuste Fassung von verarbeiten auf.
  const verarbeitenRef = useRef<(text: string, bestaetigt?: boolean) => void>(() => {});

  const spiel = spiele?.find((s) => s.id === spielId) ?? null;
  const scanModus = modus && modus !== "nachschlagen" && modus !== "rueckschub" && modus !== "aufladen" && modus !== "etiketten" ? modus : null;
  const kistenStufe: KistenStufe | null = modus === "verladen" || modus === "angekommen" || modus === "kontrolle" ? modus : null;

  useEffect(() => {
    Promise.all([
      supabase.from("service_auswahl").select("*").order("datum", { nullsFirst: false }).order("reihenfolge"),
      supabase.from("gebinde").select("id, name, art").eq("aktiv", true).order("name"),
      offeneLesen(),
      supabase.from("packliste_fortschritt").select("*"),
    ]).then(
      ([s, g, o, f]) => {
        // Fehlt der Fortschritt (Migration noch nicht eingespielt), steht er einfach nicht in der Auswahl.
        if (!f.error) setFortschritte(new Map((f.data ?? []).map((x) => [x.service_id ?? "", x])));
        if (s.error || g.error) return setFehler(fehlerText(s.error ?? g.error));
        // Ohne Offerten und ohne abgeschlossene Anlässe (View service_auswahl); Start beim nächsten Service.
        const liste = auswahlAus(s.data ?? []);
        setSpiele(liste);
        setSpielId((alt) => alt || startService(liste));
        setGebinde(g.data ?? []);
        setOffen(o);
      },
      (e: Error) => setFehler(fehlerText(e)),
    );
  }, []);

  const standLaden = useCallback(
    (service: string) => {
      void supabase.from("transport_stichprobe").select("*").eq("service_id", service).then(({ data }) => data && setStichproben(data), () => {});
      return vorratLaden(service).then(
        (s) => {
          setStand(s);
          setFehler(null);
        },
        // Ohne Netz bleibt der zuletzt geladene Stand stehen.
        (e: Error) => fehlerArt(e) !== "verbindung" && setFehler(fehlerText(e)),
      );
    },
    [],
  );

  const rueckLaden = useCallback((service: string) =>
    supabase.from("rueckschub_position").select("*").eq("service_id", service).order("art").order("name").then(
      ({ data, error }) => {
        if (error) return setFehler(fehlerText(error));
        setRueck(data ?? []);
        setFehler(null);
      },
      (e: Error) => setFehler(fehlerText(e)),
    ), []);

  // Offene Scans senden, in der Reihenfolge, in der sie gescannt wurden. Bricht beim ersten Verbindungsfehler ab.
  const senden = useCallback(async () => {
    const liste = await offeneLesen();
    for (const s of liste) {
      if (s.fehler) continue;
      const r =
        s.art === "einpacken"
          ? await supabase.rpc("beutel_einpacken", { p_seriennummer: s.seriennummer, p_kiste: s.kiste, p_zeitpunkt: s.zeitpunkt, p_ohne_netz: true })
          : await supabase.rpc("scan_erfassen", { p_code: s.code, p_service: s.service, p_stufe: s.stufe, p_scan_nummer: s.id, p_quelle: "web", p_zeitpunkt: s.zeitpunkt });
      if (r.error) {
        if (fehlerArt(r.error) === "verbindung") break;
        // Die Datenbank lehnt den Aufruf ab (z.B. fehlende Berechtigung): stehen lassen und zeigen, nicht endlos wiederholen.
        await offenSpeichern({ ...s, fehler: fehlerText(r.error) });
        continue;
      }
      // Die Datenbank hat geantwortet, aber nicht gebucht (z.B. Kiste inzwischen aufgelöst): mit ihrer Meldung stehen lassen.
      const abgelehnt = nachgesendet(s, r.data as unknown as ScanAntwort & { zaehlt?: boolean });
      if (abgelehnt) {
        await offenSpeichern({ ...s, fehler: abgelehnt });
        continue;
      }
      await offenLoeschen(s.id);
    }
    const rest = await offeneLesen();
    setOffen(rest);
    return rest;
  }, []);

  useEffect(() => {
    const beiNetz = () => void senden();
    window.addEventListener("online", beiNetz);
    const takt = setInterval(() => navigator.onLine && offen.some((s) => !s.fehler) && void senden(), 20000);
    return () => {
      window.removeEventListener("online", beiNetz);
      clearInterval(takt);
    };
  }, [senden, offen]);

  const zeigen = useCallback((e: Ergebnis) => {
    setErgebnis(e);
    signal(e.farbe);
  }, []);

  /** Rückschub eines Beutels; bei TK-Ware fragt die Datenbank zuerst «gefroren oder aufgetaut». Nur mit Netz. */
  const rueckschub = useCallback(
    async (seriennummer: string, aufgetaut?: boolean) => {
      const r = await supabase.rpc("beutel_rueckschub", {
        p_seriennummer: seriennummer, p_service: spielId,
        ...(aufgetaut === undefined ? {} : { p_aufgetaut: aufgetaut }),
        ...(aufgetaut && auftauTag ? { p_aufgetaut_am: auftauTag } : {}),
      });
      if (r.error) return zeigen({ ergebnis: "fehler", farbe: "rot", meldung: fehlerArt(r.error) === "verbindung" ? "Rückschub geht nur mit Netz." : fehlerText(r.error) });
      const a = r.data as unknown as ScanAntwort & { frage?: string; hot_fill?: boolean };
      setFrage(a.frage === "aufgetaut" ? { seriennummer, hotFill: !!a.hot_fill } : null);
      zeigen(a);
      void rueckLaden(spielId);
    },
    [spielId, auftauTag, zeigen, rueckLaden],
  );

  /** Ohne Netz: vorläufig prüfen und, wenn es passt, in die Warteschlange legen. */
  const ohneNetz = useCallback(
    async (scan: ScanInhalt, bestaetigt = false) => {
      if (!stand) return zeigen({ ergebnis: "ohne_stand", farbe: "rot", meldung: "Ohne Netz und ohne geladene Packliste lässt sich nicht scannen." });
      const v = scan.art === "einpacken" ? beutelVorpruefen(stand.vorrat, offen, scan.seriennummer, scan.kiste, bestaetigt) : kisteVorpruefen(stand.vorrat, offen, scan.code, scan.stufe);
      if (v.buchen) {
        const neu = { ...scan, id: crypto.randomUUID(), zeitpunkt: new Date().toISOString(), service: spielId } as OffenerScan;
        await offenSpeichern(neu);
        setOffen(await offeneLesen());
      }
      // Die Seriennummer braucht der Knopf «Trotzdem einpacken» (FIFO-Warnung ohne Netz).
      zeigen(scan.art === "einpacken" ? { ...v, seriennummer: scan.seriennummer } : v);
    },
    [stand, offen, spielId, zeigen],
  );

  const verarbeiten = useCallback(
    async (text: string, bestaetigt = false) => {
      if (beschaeftigt.current || !modus) return;
      const c = scanCodeLesen(text);
      if (c.art === "unbekannt") return zeigen({ ergebnis: "unbekannt", farbe: "rot", meldung: "Unbekannter Code." });
      if (modus === "nachschlagen") {
        const pfad = nachschlagenPfad(c);
        if (pfad) router.push(pfad);
        return;
      }
      beschaeftigt.current = true;
      try {
        if (modus === "rueckschub") {
          if (c.art === "kiste") return zeigen({ ergebnis: "kiste", farbe: "gruen", meldung: `Kiste ${c.code}: jetzt die Beutel darin scannen.` });
          return await rueckschub(c.seriennummer);
        }
        if (modus === "etiketten") {
          if (c.art === "kiste") return zeigen({ ergebnis: "kein_beutel", farbe: "rot", meldung: "Das ist eine Kiste. Hier werden Etiketten von Beuteln gescannt." });
          const r = await supabase.from("lager_einheit").select("seriennummer, zustand, produkt, produkt_code, menge, einheit, verbrauchen_bis, entsorgt_grund").eq("seriennummer", c.seriennummer).maybeSingle();
          if (r.error) return zeigen({ ergebnis: "fehler", farbe: "rot", meldung: fehlerArt(r.error) === "verbindung" ? "Etiketten löschen geht nur mit Netz." : fehlerText(r.error) });
          const v = vormerken(loeschListe, c.seriennummer, r.data);
          setLoeschListe(v.liste);
          return zeigen(v.antwort);
        }
        if (modus === "packen") {
          if (c.art === "kiste") {
            let k = stand?.vorrat.kisten.find((x) => x.code === c.code);
            if (!k) {
              // Vielleicht eben erst angelegt: Stand neu laden (ohne Netz bleibt es beim alten).
              const neu = await vorratLaden(spielId).catch(() => null);
              if (neu) setStand(neu);
              k = neu?.vorrat.kisten.find((x) => x.code === c.code);
            }
            if (!k) return zeigen({ ergebnis: "anderes_spiel", farbe: "rot", meldung: `Kiste ${c.code} gehört nicht ${begriff(spiel).zuDiesem}.` });
            if (k.zustand !== "offen") return zeigen({ ergebnis: "kiste_nicht_offen", farbe: "rot", meldung: `${kisteTitel(k)} ist ${kistenZustand(k.zustand).text}: einpacken geht nur in offene Kisten.` });
            setAktiv(k.code);
            return zeigen({ ergebnis: "kiste", farbe: "gruen", meldung: `${kisteTitel(k)} gewählt. Jetzt Beutel scannen.` });
          }
          if (!aktiv) return zeigen({ ergebnis: "keine_kiste", farbe: "rot", meldung: "Zuerst das Etikett einer Kiste scannen oder eine Kiste anlegen." });
          const r = await supabase.rpc("beutel_einpacken", { p_seriennummer: c.seriennummer, p_kiste: aktiv, p_bestaetigt: bestaetigt });
          if (r.error) {
            if (fehlerArt(r.error) === "verbindung") return await ohneNetz({ art: "einpacken", seriennummer: c.seriennummer, kiste: aktiv }, bestaetigt);
            return zeigen({ ergebnis: "fehler", farbe: "rot", meldung: fehlerText(r.error) });
          }
          zeigen({ ...(r.data as unknown as ScanAntwort), seriennummer: c.seriennummer });
          const produkt = stand?.vorrat.beutel.find((b) => b.seriennummer === c.seriennummer)?.produkt_id;
          setHervor(positionZuProdukt(stand?.positionen ?? [], produkt)?.position ?? null);
          void standLaden(spielId);
          return;
        }
        if (modus === "aufladen") {
          if (c.art !== "kiste") return zeigen({ ergebnis: "kein_kistencode", farbe: "rot", meldung: "Das ist ein Beutel. Beim Aufladen werden Kisten, Rollwagen und Paletten gescannt." });
          let l = stand?.lade.find((x) => x.code === c.code);
          if (!l) {
            // Eben angelegt oder Palette eines anderen Services desselben Anlasses.
            const neu = await vorratLaden(spielId).catch(() => null);
            if (neu) setStand(neu);
            l = neu?.lade.find((x) => x.code === c.code);
            if (!l) {
              const t = await supabase.from("ladeliste").select("*").eq("code", c.code).maybeSingle();
              if (t.data?.traeger) {
                const fremd = t.data;
                l = fremd;
                setStand((s) => (s ? { ...s, lade: [...s.lade, fremd] } : s));
              }
            }
          }
          if (l?.traeger) {
            setTraegerAktiv(c.code);
            setLetzteKiste(null);
            return zeigen({ ergebnis: "traeger", farbe: "gruen", meldung: `${kisteTitel(l)} gewählt (${ladeInhalt(l)}, ${gewichtTraeger(l)}). Jetzt Kisten scannen.` });
          }
          if (!traegerAktiv) return zeigen({ ergebnis: "kein_traeger", farbe: "rot", meldung: "Zuerst das Etikett eines Rollwagens oder einer Palette scannen, oder einen neuen anlegen." });
          const r = await supabase.rpc("kiste_aufladen", { p_kiste: c.code, p_traeger: traegerAktiv });
          if (r.error) return zeigen({ ergebnis: "fehler", farbe: "rot", meldung: fehlerArt(r.error) === "verbindung" ? "Aufladen geht nur mit Netz." : fehlerText(r.error) });
          const a = r.data as unknown as Ergebnis & { aufgeladen?: boolean };
          if (l && a.aufgeladen !== false) setLetzteKiste({ code: c.code, laufnummer: l.laufnummer ?? 0, produkt: l.produkt });
          zeigen(a);
          void standLaden(spielId);
          return;
        }
        // Verladen, Kontrolle und Ankunft: nur Kisten, Rollwagen und Paletten.
        if (c.art !== "kiste" || !kistenStufe) return zeigen({ ergebnis: "kein_kistencode", farbe: "rot", meldung: "Das ist ein Beutel. Hier werden Kisten gescannt." });
        const nummer = crypto.randomUUID();
        const r = await supabase.rpc("scan_erfassen", { p_code: c.code, p_service: spielId, p_stufe: kistenStufe, p_scan_nummer: nummer, p_quelle: "web" });
        if (r.error) {
          if (fehlerArt(r.error) === "verbindung") return await ohneNetz({ art: "kiste", code: c.code, stufe: kistenStufe });
          return zeigen({ ergebnis: "fehler", farbe: "rot", meldung: fehlerText(r.error) });
        }
        zeigen(r.data as unknown as Ergebnis);
        void standLaden(spielId);
      } finally {
        beschaeftigt.current = false;
      }
    },
    [modus, kistenStufe, stand, aktiv, traegerAktiv, spielId, spiel, router, zeigen, ohneNetz, standLaden, rueckschub, loeschListe],
  );
  useEffect(() => {
    verarbeitenRef.current = verarbeiten;
  }, [verarbeiten]);

  // Kamera läuft, solange gescannt wird. Der Bildschirm bleibt an, wo der Browser das kann.
  const scannt = modus !== null && ansicht === "scan";
  useEffect(() => {
    if (!scannt || !videoRef.current) return;
    let gilt = true;
    let k: Kamera | null = null;
    let wach: { release: () => Promise<void> } | null = null;
    kameraStarten(videoRef.current, (text) => {
      const jetzt = Date.now();
      if (istWiederholung(letzter.current, text, jetzt)) return;
      letzter.current = { text, zeit: jetzt };
      verarbeitenRef.current(text);
    }).then(
      (neu) => {
        if (!gilt) return neu.stoppen();
        k = neu;
        setKamera(neu);
        setKameraHinweis(null);
      },
      (e) => gilt && setKameraHinweis(kameraFehler(e)),
    );
    (navigator as unknown as { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request("screen").then(
      (w) => (gilt ? (wach = w) : void w.release()),
      () => {},
    );
    return () => {
      gilt = false;
      k?.stoppen();
      void wach?.release();
      setKamera(null);
      setLicht(false);
    };
  }, [scannt]);

  function starten(m: Modus) {
    setErgebnis(null);
    setGepackt(null);
    setEben(new Set());
    setAktiv("");
    setTraegerAktiv("");
    setLetzteKiste(null);
    setOeffnenGrund(null);
    setHervor(null);
    // Packen beginnt mit der Liste, wie Einkaufen mit dem Zettel.
    setAnsicht(m === "packen" ? "fehlt" : "scan");
    setVonHand(false);
    letzter.current = null;
    setStand(null);
    setModus(m);
    setFrage(null);
    setRueck(null);
    setLoeschListe([]);
    setLoeschFrage(false);
    setWahlOffen(false);
    setAbschluss(null);
    if (m === "rueckschub") {
      // Auftautag vorschlagen: der Tag des Services.
      setAuftauTag(spiel?.datum ?? "");
      void rueckLaden(spielId);
    } else if (m !== "nachschlagen" && m !== "etiketten") void standLaden(spielId);
    void senden();
  }

  // Rollwagen und Paletten legt «Aufladen» an; eine Palette nimmt keine Beutel.
  const packGebinde = gebinde.filter((g) => g.art !== "palette");
  const ifco = gebinde.filter((g) => g.art === "ifco");

  /** Neuer Rollwagen oder neue Palette für dieses Spiel; das Etikett des Rollwagens kommt in die Liste «Zu drucken» auf «Heute». */
  async function traegerAnlegen(art: "rollwagen" | "palette") {
    const g = gebinde.find((x) => x.art === art);
    if (!g) return zeigen({ ergebnis: "gebinde", farbe: "rot", meldung: `Kein aktives Gebinde «${art === "rollwagen" ? "Rollwagen" : "Palette"}» erfasst.` });
    // Eine neue Palette heisst: die bisherige Palette ist fertig, ihr Etikett wird gedruckt.
    const vorige = art === "palette" && aktiverTraeger?.gebinde_art === "palette" && !aktiverTraeger.eingerollt_am ? traegerAktiv : undefined;
    const r = await supabase.rpc("kiste_erstellen", { p_service: spielId, p_gebinde: g.id, ...(vorige ? { p_vorige: vorige } : {}) });
    if (r.error) return zeigen({ ergebnis: "fehler", farbe: "rot", meldung: fehlerArt(r.error) === "verbindung" ? "Anlegen geht nur mit Netz." : fehlerText(r.error) });
    const k = r.data as unknown as { code: string; laufnummer: number; vorige?: Ergebnis | null };
    await standLaden(spielId);
    setTraegerAktiv(k.code);
    setLetzteKiste(null);
    const titel = kisteTitel({ laufnummer: k.laufnummer, gebinde_art: art });
    zeigen({
      ergebnis: "traeger",
      farbe: "gruen",
      meldung: `${vorigeText(k.vorige)}${titel} angelegt (${k.code}). ${art === "palette" ? "Kisten scannen; das Etikett kommt, wenn die Palette fertig ist." : "Etikett auf «Heute» unter «Zu drucken». Kisten scannen."}`,
    });
  }

  /** Beipack: IFCO-Kiste mit Kleinteilen zur gewählten Kiste oder Kühlbox. Danach wird in den Beipack gepackt. */
  async function beipackAnlegen() {
    if (!aktiv) return;
    const g = ifco.find((x) => x.id === gebindeWahl) ?? ifco[0];
    if (!g) return zeigen({ ergebnis: "gebinde", farbe: "rot", meldung: "Kein aktives IFCO-Gebinde erfasst." });
    const r = await supabase.rpc("beipack_erstellen", { p_kiste: aktiv, p_gebinde: g.id });
    if (r.error) return zeigen({ ergebnis: "fehler", farbe: "rot", meldung: fehlerArt(r.error) === "verbindung" ? "Beipack lässt sich nur mit Netz anlegen." : fehlerText(r.error) });
    const k = r.data as unknown as { code: string; laufnummer: number; beipack_zu: string; vorige?: Ergebnis | null };
    await standLaden(spielId);
    setAktiv(k.code);
    zeigen({ ergebnis: "kiste", farbe: "gruen", meldung: `${vorigeText(k.vorige)}Beipack ${kisteTitel({ laufnummer: k.laufnummer })} zu ${k.beipack_zu} angelegt (${k.code}). Kleinteile scannen oder abhaken; das Etikett kommt, wenn der Beipack voll ist.` });
  }

  /** IFCO-Kiste zwischen sortenrein und gemischt umstellen. Nur mit Netz; sortenrein nur mit höchstens einem Produkt drin. */
  async function mischenUmschalten(code: string, gemischt: boolean) {
    const r = await supabase.rpc("kiste_gemischt_setzen", { p_kiste: code, p_gemischt: gemischt });
    if (r.error) return zeigen({ ergebnis: "fehler", farbe: "rot", meldung: fehlerArt(r.error) === "verbindung" ? "Umstellen geht nur mit Netz." : fehlerText(r.error) });
    await standLaden(spielId);
    zeigen({ ergebnis: "kiste", farbe: "gruen", meldung: gemischt ? "Kiste ist gemischt: verschiedene Produkte erlaubt." : "Kiste ist sortenrein: nur ein Produkt." });
  }

  /** Palette einrollen, öffnen (mit Grund) oder eine Kiste wieder abladen. Nur mit Netz. */
  async function traegerAktion(art: "einrollen" | "oeffnen" | "abladen") {
    const r =
      art === "einrollen" ? await supabase.rpc("palette_einrollen", { p_palette: traegerAktiv })
        : art === "oeffnen" ? await supabase.rpc("palette_oeffnen", { p_palette: traegerAktiv, p_grund: (oeffnenGrund ?? "").trim() })
          : await supabase.rpc("kiste_abladen", { p_kiste: letzteKiste?.code ?? "" });
    if (r.error) return zeigen({ ergebnis: "fehler", farbe: "rot", meldung: fehlerArt(r.error) === "verbindung" ? "Das geht nur mit Netz." : fehlerText(r.error) });
    const a = r.data as unknown as Ergebnis;
    zeigen(a);
    if (art === "oeffnen" && a.farbe !== "rot") setOeffnenGrund(null);
    if (art === "abladen" && a.farbe === "gruen") setLetzteKiste(null);
    void standLaden(spielId);
  }

  /** Standort der Kiste, Palette oder des Rollwagens setzen (leer = entfernen). Nur mit Netz. */
  async function standortSetzen(code: string, lagerort: string) {
    const r = await supabase.rpc("kiste_standort_setzen", { p_kiste: code, p_lagerort: (lagerort || null) as string });
    if (r.error) return zeigen({ ergebnis: "fehler", farbe: "rot", meldung: fehlerArt(r.error) === "verbindung" ? "Das geht nur mit Netz." : fehlerText(r.error) });
    const a = r.data as unknown as Ergebnis;
    zeigen(a);
    if (a.farbe !== "rot") setStandortWahl(null);
    void standLaden(spielId);
  }

  /** Vorgemerkte Beutel ausbuchen (Grund «nicht produziert»), einen nach dem anderen. Was die Datenbank ablehnt, bleibt mit ihrer Meldung in der Liste. */
  async function etikettenLoeschen() {
    setLoescht(true);
    const abgelehnt = new Map<string, string>();
    let ohneVerbindung = false;
    for (const v of loeschListe) {
      if (ohneVerbindung) {
        abgelehnt.set(v.seriennummer, "Keine Verbindung: nicht ausgebucht.");
        continue;
      }
      const r = await supabase.rpc("einheit_ausbuchen", { p_seriennummer: v.seriennummer, p_grund: LOESCH_GRUND });
      if (!r.error) continue;
      ohneVerbindung = fehlerArt(r.error) === "verbindung";
      abgelehnt.set(v.seriennummer, ohneVerbindung ? "Keine Verbindung: nicht ausgebucht." : fehlerText(r.error));
    }
    const e = loeschErgebnis(loeschListe, abgelehnt);
    setLoeschListe(e.liste);
    setLoescht(false);
    setLoeschFrage(false);
    zeigen(e.antwort);
  }

  async function kisteAnlegen() {
    const wahl = gebindeWahl || (packGebinde.length === 1 ? packGebinde[0].id : "");
    if (!wahl) return zeigen({ ergebnis: "gebinde", farbe: "rot", meldung: "Bitte das Gebinde der Kiste wählen." });
    // Neue Kiste heisst: die bisher beladene Kiste ist voll, ihr Etikett wird gedruckt.
    const r = await supabase.rpc("kiste_erstellen", { p_service: spielId, p_gebinde: wahl, ...(aktiv ? { p_vorige: aktiv } : {}) });
    if (r.error) return zeigen({ ergebnis: "fehler", farbe: "rot", meldung: fehlerArt(r.error) === "verbindung" ? "Kisten lassen sich nur mit Netz anlegen." : fehlerText(r.error) });
    const k = r.data as unknown as { code: string; laufnummer: number; gemischt?: boolean; vorige?: Ergebnis | null };
    const art = gebinde.find((g) => g.id === wahl)?.art;
    await standLaden(spielId);
    setAktiv(k.code);
    setNeueKiste(false);
    zeigen({
      ergebnis: "kiste",
      farbe: "gruen",
      meldung: `${vorigeText(k.vorige)}${kisteTitel({ laufnummer: k.laufnummer, gebinde_art: art })} angelegt (${k.code}${k.gemischt ? ", gemischt" : ""}). ${art === "rollwagen" ? "Etikett auf «Heute» unter «Zu drucken». Beutel scannen." : "Beutel scannen; das Etikett kommt, wenn die Kiste voll ist."}`,
    });
  }

  /** «Kiste voll» (Packen): Etikett in die Liste «Zu drucken» auf «Heute»; «Palette fertig»: Etikett drucken. Nur mit Netz. */
  async function voll(code: string): Promise<Ergebnis | null> {
    const r = await supabase.rpc("kiste_voll", { p_kiste: code });
    if (r.error) {
      zeigen({ ergebnis: "fehler", farbe: "rot", meldung: fehlerArt(r.error) === "verbindung" ? "Das Etikett lässt sich nur mit Netz drucken." : fehlerText(r.error) });
      return null;
    }
    const a = r.data as unknown as Ergebnis;
    zeigen(a);
    void standLaden(spielId);
    return a;
  }

  /** Packen oder Aufladen beenden: die Kiste oder Palette, die gerade beladen wird, ist voll und bekommt ihr Etikett. */
  async function beenden() {
    const code = modus === "packen" ? aktiv : modus === "aufladen" && aktiverTraeger?.gebinde_art === "palette" && !aktiverTraeger.eingerollt_am ? traegerAktiv : "";
    let text: string | null = null;
    if (code) {
      const r = await supabase.rpc("kiste_voll", { p_kiste: code });
      const a = r.data as unknown as Ergebnis | null;
      text = r.error ? `Etikett nicht gedruckt: ${fehlerArt(r.error) === "verbindung" ? "keine Verbindung" : fehlerText(r.error)}. Auf der Packliste «Etikett drucken» wählen.` : a?.farbe === "gruen" ? a.meldung : null;
    }
    setModus(null);
    setAbschluss(text);
  }

  /** Position ohne Etikett abhaken (in die gewählte Kiste, falls eine gewählt ist) oder zurücknehmen. Nur mit Netz. */
  async function positionUmschalten(p: Position, haken: boolean) {
    if (!p.komponente_id || !p.einheit || !p.position) return;
    setHakt(p.position);
    try {
      const r = haken
        ? await supabase.rpc("position_abhaken", { p_service: spielId, p_komponente: p.komponente_id, p_einheit: p.einheit, ...(aktiv ? { p_kiste: aktiv } : {}) })
        : await supabase.rpc("position_zuruecknehmen", { p_service: spielId, p_komponente: p.komponente_id, p_einheit: p.einheit });
      if (r.error) {
        return zeigen({ ergebnis: "fehler", farbe: "rot", meldung: fehlerArt(r.error) === "verbindung" ? "Abhaken geht nur mit Netz." : fehlerText(r.error) });
      }
      zeigen(r.data as unknown as ScanAntwort);
      setHervor(p.position);
      await standLaden(spielId);
    } finally {
      setHakt(null);
    }
  }

  /** Nur die Packliste neu laden: schnell, ohne den ganzen Lagerbestand. Der folgt beim Wechsel zum Scannen. */
  async function listeLaden() {
    vorratAlt.current = true;
    const [p, f, l] = await Promise.all([
      supabase.from("packliste_position").select("*").eq("service_id", spielId).order("abteilung_sortierung").order("name"),
      supabase.from("packliste_fortschritt").select("*").eq("service_id", spielId).maybeSingle(),
      supabase.from("ladeliste").select("*").eq("service_id", spielId).order("laufnummer"),
    ]);
    if (p.error) return setFehler(fehlerText(p.error));
    setStand((alt) => alt && { ...alt, positionen: p.data ?? [], fortschritt: f.error ? alt.fortschritt : f.data ?? null, lade: l.error ? alt.lade : l.data ?? [] });
  }

  /** «Gepackt» ohne Scan: bucht die Positionen in Kisten (Datenbank, älteste Beutel zuerst). Nur mit Netz. */
  async function packen(ort: string, positionen: Position[]) {
    const ids = positionen.flatMap((p) => (p.position ? [p.position] : []));
    setHakt(ort);
    try {
      const r = await supabase.rpc("positionen_packen", { p_service: spielId, p_positionen: ids });
      if (r.error) {
        return setGepackt({ ort, antwort: { ergebnis: "fehler", farbe: "rot", meldung: fehlerArt(r.error) === "verbindung" ? "Nicht gebucht: Packen ohne Scan geht nur mit Netz." : fehlerText(r.error) } });
      }
      setErgebnis(null);
      setEben((alt) => new Set([...alt, ...ids]));
      setGepackt({ ort, antwort: r.data as unknown as PackAntwort });
      await listeLaden();
    } finally {
      setHakt(null);
    }
  }

  async function packenZurueck(vorgang: string) {
    const ort = gepackt?.ort ?? "";
    setHakt(ort);
    try {
      const r = await supabase.rpc("packen_zuruecknehmen", { p_vorgang: vorgang });
      if (r.error) return setGepackt({ ort, antwort: { ergebnis: "fehler", farbe: "rot", meldung: fehlerArt(r.error) === "verbindung" ? "Rückgängig geht nur mit Netz." : fehlerText(r.error), vorgang } });
      setGepackt({ ort, antwort: r.data as unknown as PackAntwort });
      await listeLaden();
    } finally {
      setHakt(null);
    }
  }

  /** Alle gepackten Kisten sind voll: ihre Etiketten kommen auf «Heute» in die Liste «Zu drucken». */
  async function kistenFertig() {
    setHakt("kisten");
    try {
      const r = await supabase.rpc("kisten_fertig", { p_service: spielId });
      setGepackt({ ort: "kisten", antwort: r.error ? { ergebnis: "fehler", farbe: "rot", meldung: fehlerArt(r.error) === "verbindung" ? "Etiketten gehen nur mit Netz." : fehlerText(r.error) } : (r.data as unknown as PackAntwort) });
    } finally {
      setHakt(null);
    }
  }

  /** Von der Packliste zur Kamera; vorher den Lagerbestand auffrischen, falls ohne Scan gepackt wurde. */
  function zumScannen() {
    setAnsicht("scan");
    setEben(new Set());
    setGepackt(null);
    if (vorratAlt.current) {
      vorratAlt.current = false;
      void standLaden(spielId);
    }
  }

  const aktiveKiste = stand?.vorrat.kisten.find((k) => k.code === aktiv) ?? null;
  // Zur Wahl ohne Scan: offene Kisten (Packen) und offene Paletten dieses Services (Aufladen).
  const offeneKisten = (stand?.vorrat.kisten ?? []).filter((k) => k.zustand === "offen" && !k.traeger && k.code !== aktiv);
  const offeneTraeger = (stand?.lade ?? []).filter((l) => l.traeger && l.gebinde_art === "palette" && l.zustand === "offen" && l.code !== traegerAktiv);
  // Kiste, Palette oder Rollwagen, deren Standort sich gerade setzen lässt (Packen: aktive Kiste, Aufladen: Ladungsträger).
  const standortCode = modus === "packen" ? aktiveKiste?.code ?? null : modus === "aufladen" ? traegerAktiv || null : null;
  const standortJetzt = standortCode ? stand?.lade.find((l) => l.code === standortCode) ?? null : null;
  const hervorPosition = stand?.positionen.find((p) => p.position === hervor) ?? null;
  const wartend = offen.filter((s) => s.art === "einpacken" && s.kiste === aktiv).length;
  const fehlend = useMemo(() => (stand && kistenStufe ? kistenOffen(stand.vorrat, offen, kistenStufe) : []), [stand, offen, kistenStufe]);
  const wartet = wartetText(offen);
  // Temperatur-Stichprobe F 5.4: beim Aufladen vor dem Einrollen gilt sie als Messung beim Verladen.
  const transportStufe = modus === "verladen" || modus === "angekommen" ? modus : modus === "aufladen" ? "verladen" : null;
  const aktiverTraeger = stand?.lade.find((l) => l.code === traegerAktiv) ?? null;
  // Gewicht eines Rollwagens, auf den direkt gepackt wird (Kleinanlass ganz auf dem Rollwagen).
  const aktiveLade = stand?.lade.find((l) => l.code === aktiv) ?? null;
  // Kontrolle nur bei Anlässen mit Sicherheitskontrolle; «Etiketten löschen» nicht für die Stufe «Scannen» (lager_recht: etikett_stornieren).
  const sichtbareStufen = STUFEN.filter((s) => (s.modus !== "kontrolle" || !!spiel?.anlass.sicherheitskontrolle) && (s.modus !== "etiketten" || stufe !== "scannen"));
  const temperaturOffen = transportStufe ? stichprobeOffen(stichproben, transportStufe) : "";

  // 1. Spiel und Stufe wählen.
  if (!modus) {
    return (
      <main className="pl-main">
        <header className="pl-head">
          <div>
            <div className="pl-crumb"><Link href="/packliste/">Packliste</Link></div>
            <h1 className="pl-h1">Scannen</h1>
            <div className="pl-sub">Anlass und Stufe wählen. Packliste und Lagerbestand werden dann geladen.</div>
          </div>
        </header>
        {fehler ? <Notice role="alert" title="Nicht geladen">{fehler}</Notice> : null}
        {abschluss ? <Notice role="status" title="Etikett">{abschluss}</Notice> : null}
        {wartet ? (
          <Notice role="status" title={wartet}>
            Sie werden gesendet, sobald das Gerät Netz hat und diese Seite offen ist.{" "}
            <span className="pl-actions"><Button onClick={() => void senden()}>Jetzt senden</Button></span>
          </Notice>
        ) : null}
        {spiele === null ? (
          fehler ? null : <Skeleton variant="karte" label="Anlässe werden geladen" />
        ) : spiele.length ? (
          <>
            <Select id="scannen-spiel" label="Anlass und Service" value={spielId} onChange={setSpielId} options={spiele.map((s) => ({ value: s.id, label: [serviceLabel({ anlass: s.anlass.name, service: s.name, datum: s.datum }, fortschritte.get(s.id)), auswahlZusatz(s)].filter(Boolean).join(" · ") }))} />
            <div className="pl-stack">
              {sichtbareStufen.map((s) => (
                <Card key={s.modus} title={s.titel} meta={s.text} actions={<Button variant={s.modus === "nachschlagen" ? "secondary" : "primary"} ariaLabel={`${s.titel} starten`} onClick={() => starten(s.modus)}>Starten</Button>} />
              ))}
            </div>
          </>
        ) : (
          <EmptyState title="Noch nichts zu scannen" text="Gescannt wird für die Services bestätigter Anlässe." />
        )}
        <Card title="Inventur" meta="Lager zählen, unabhängig vom Anlass: Beutel, Zukauf und Rohware pro Lagerort" actions={<Button variant="primary" href="/scannen/inventur/" ariaLabel="Inventur öffnen">Öffnen</Button>} />
      </main>
    );
  }

  const stufenTitel = STUFEN.find((s) => s.modus === modus)?.titel ?? "";

  // Etiketten löschen: Rückfrage vor dem Ausbuchen, in der Scan-Ansicht und in der Liste dieselbe.
  const loeschDialog = loeschFrage ? (
    <Dialog
      open
      id="etiketten-loeschen"
      title={`${etikettenText(loeschListe.length)} löschen?`}
      meta={kurzText(loeschListe)}
      onClose={() => !loescht && setLoeschFrage(false)}
      onCancel={(e) => loescht && e.preventDefault()}
      actions={
        <>
          <Button variant="primary" onClick={() => setLoeschFrage(false)} disabled={loescht}>Abbrechen</Button>
          <Button onClick={() => void etikettenLoeschen()} disabled={loescht}>{loescht ? "Wird gelöscht …" : "Löschen"}</Button>
        </>
      }
    >
      <p>Die Beutel werden mit dem Grund «{LOESCH_GRUND}» ausgebucht und zählen nicht mehr zum Bestand. Das lässt sich in der App nicht rückgängig machen.</p>
      <p className="pl-small">Nur für Etiketten, zu denen es keinen Beutel gibt. Ware entsorgen (abgelaufen, beschädigt, Qualität) geht auf der Seite «Lager».</p>
    </Dialog>
  ) : null;

  // 4e. Etiketten löschen: was vorgemerkt ist, pro Produkt und pro Beutel; einzelne wieder entfernen.
  if (ansicht === "fehlt" && modus === "etiketten") {
    return (
      <main className="pl-main">
        <header className="pl-head">
          <div>
            <div className="pl-crumb">Lager · Etiketten löschen</div>
            <h1 className="pl-h1">Vorgemerkte Etiketten</h1>
            <div className="pl-sub">Zu viel gedruckte Etiketten von nicht produzierten Beuteln. Ausgebucht wird erst mit «Löschen».</div>
          </div>
          <div className="pl-actions"><Button onClick={() => setAnsicht("scan")}>Zurück zum Scannen</Button></div>
        </header>
        {ergebnis ? <Notice role="status" tone={tonVon(ergebnis.farbe)} title={ergebnis.meldung} /> : null}
        {loeschListe.length ? (
          <>
            <Card title="Pro Produkt" meta={`${etikettenText(loeschListe.length)} vorgemerkt`}>
              <DataTable
                columns={[
                  { key: "produkt", label: "Produkt", subKey: "produkt_code" },
                  { key: "beutel", label: "Etiketten", numeric: true, render: (r) => formatZahl(r.beutel as number) },
                  { key: "menge", label: "Menge", numeric: true },
                ]}
                rows={proProdukt(loeschListe)}
              />
            </Card>
            <Card title="Etiketten" meta="Falsch gescannt? Mit «Entfernen» bleibt der Beutel im Lager.">
              <DataTable
                columns={[
                  { key: "seriennummer", label: "Seriennummer", render: (r) => <span className="pl-mono">{r.seriennummer as string}</span> },
                  { key: "produkt", label: "Produkt", subKey: "fehler" },
                  { key: "menge", label: "Menge", numeric: true, render: (r) => formatMengeLesbar(r.menge as number | null, r.einheit as string | null) },
                  { key: "verbrauchen_bis", label: "Verbrauchen bis", render: (r) => formatDatum(r.verbrauchen_bis as string | null) },
                  { key: "aktion", label: <span className="pl-sr">Aktionen</span>, render: (r) => <Button ariaLabel={`Beutel ${r.seriennummer as string} aus der Liste entfernen`} disabled={loescht} onClick={() => setLoeschListe((l) => l.filter((v) => v.seriennummer !== r.seriennummer))}>Entfernen</Button> },
                ]}
                rows={loeschListe.map((v) => ({ ...v, id: v.seriennummer }))}
              />
            </Card>
          </>
        ) : (
          <EmptyState title="Nichts vorgemerkt" text="Etiketten scannen, die gedruckt, aber nicht gebraucht wurden." />
        )}
        <p className="pl-small">Beim Beenden verfällt die Liste: Was nicht gelöscht ist, bleibt im Lager. Etiketten löschen geht nur mit Netz.</p>
        <div className="pl-actions">
          {loeschListe.length ? <Button variant="primary" disabled={loescht} onClick={() => setLoeschFrage(true)}>{`${etikettenText(loeschListe.length)} löschen`}</Button> : null}
          <Button onClick={() => setAnsicht("scan")}>Scannen</Button>
          <Button disabled={loescht} onClick={() => setModus(null)}>Etiketten löschen beenden</Button>
        </div>
        {loeschDialog}
      </main>
    );
  }

  // 4r. Rückschub: was mitging, was zurück ist, was entsorgt wurde; Restmengen der Positionen ohne Etikett.
  if (ansicht === "fehlt" && modus === "rueckschub") {
    const st = rueckschubStand(rueck ?? []);
    const beutel = (rueck ?? []).filter((p) => p.art === "beutel");
    const ohne = (rueck ?? []).filter((p) => p.art === "abhaken");
    const restSpeichern = async (p: RueckPosition) => {
      const menge = Number((reste[p.position ?? ""] ?? "").replace(",", "."));
      if (!p.komponente_id || !p.einheit || !Number.isFinite(menge)) return;
      const r = await supabase.rpc("rest_erfassen", { p_service: spielId, p_komponente: p.komponente_id, p_einheit: p.einheit, p_menge: menge });
      if (r.error) return zeigen({ ergebnis: "fehler", farbe: "rot", meldung: fehlerArt(r.error) === "verbindung" ? "Erfassen geht nur mit Netz." : fehlerText(r.error) });
      zeigen(r.data as unknown as ScanAntwort);
      void rueckLaden(spielId);
    };
    return (
      <main className="pl-main">
        <header className="pl-head">
          <div>
            <div className="pl-crumb">{spiel ? `${spiel.anlass.name} · ${spiel.name}${spiel.datum ? ` · ${formatDatum(spiel.datum)}` : ""}` : ""}</div>
            <h1 className="pl-h1">Rückschub</h1>
            <div className="pl-sub">Gekühlt und TK gefroren gehen mit gleichem Datum zurück. TK aufgetaut wird entsorgt, Hot-Fill aufgetaut hält 20 Tage ab dem Auftauen (neues Etikett).</div>
          </div>
          <div className="pl-actions"><Button variant="primary" onClick={() => setAnsicht("scan")}>Scannen</Button></div>
        </header>
        {fehler ? <Notice role="alert" title="Nicht geladen">{fehler}</Notice> : null}
        {ergebnis ? <Notice role="status" tone={tonVon(ergebnis.farbe)} title={ergebnis.meldung} /> : null}
        <div className="pl-list-row">
          <span className="pl-lead pl-mono">{fortschrittText(st)}</span>
          <span className="pl-progress" role="progressbar" aria-label="Rückschub erledigt" aria-valuemin={0} aria-valuemax={st.positionen} aria-valuenow={st.erledigt}>
            <span className="pl-progress__bar" style={{ width: `${fortschrittBreite(st)}%` }} />
          </span>
        </div>
        {rueck === null ? (
          fehler ? null : <Skeleton variant="karte" label="Rückschub wird geladen" />
        ) : !rueck.length ? (
          <EmptyState title="Nichts mitgenommen" text="Für diesen Service wurde nichts gepackt oder abgehakt." />
        ) : (
          <>
            {beutel.length ? (
              <section>
                <h2 className="pl-section-title">Beutel mit Etikett</h2>
                {beutel.map((p) => (
                  <div key={p.position} className={p.erledigt ? "pl-pass pl-pass--erledigt" : "pl-pass"} title={p.herleitung ?? undefined}>
                    <div className="pl-pass__haken">
                      <label className="pl-pass__kaestchen">
                        <input type="checkbox" checked={!!p.erledigt} disabled aria-label={`${p.name}: wird mit dem Scan erledigt`} />
                      </label>
                      <span className="pl-pass__text">
                        <span className="pl-pass__name">{p.name}</span>
                        <span className="pl-pass__lager"><span>{rueckschubText(p)}</span></span>
                      </span>
                    </div>
                  </div>
                ))}
              </section>
            ) : null}
            {ohne.length ? (
              <section>
                <h2 className="pl-section-title">Ohne Etikett: Restmenge</h2>
                {ohne.map((p) => (
                  <form key={p.position} className="pl-stack" title={p.herleitung ?? undefined} onSubmit={(e) => { e.preventDefault(); void restSpeichern(p); }}>
                    <TextField
                      id={`rest-${p.position}`}
                      label={`${p.name} zurück (${p.einheit ?? ""})`}
                      value={reste[p.position ?? ""] ?? (p.menge_zurueck === null ? "" : String(p.menge_zurueck))}
                      onChange={(e) => setReste((r) => ({ ...r, [p.position ?? ""]: wert(e) }))}
                      numeric
                      hint={rueckschubText(p)}
                    />
                    <div className="pl-actions"><Button type="submit" disabled={!(reste[p.position ?? ""] ?? "").trim()}>Speichern</Button></div>
                  </form>
                ))}
              </section>
            ) : null}
          </>
        )}
        <p className="pl-small">Nicht zurückgescannte Beutel gelten beim Abschluss des Services als verbraucht. Rückschub geht nur mit Netz.</p>
        <div className="pl-actions">
          <Button variant="primary" onClick={() => setAnsicht("scan")}>Scannen</Button>
          <Button onClick={() => setModus(null)}>Rückschub beenden</Button>
        </div>
      </main>
    );
  }

  // 4a. Packen: die Packliste wie eine Einkaufsliste. Ein Tipp bucht Beutel und Kisten; Scannen geht weiterhin.
  if (ansicht === "fehlt" && modus === "packen") {
    const fortschritt = stand?.fortschritt ?? null;
    const gruppen = abteilungen(stand?.positionen ?? [], listeFilter === "offen", eben);
    return (
      <main className="pl-main">
        <header className="pl-head">
          <div>
            <div className="pl-crumb">{spiel ? `${spiel.anlass.name} · ${spiel.name}${spiel.datum ? ` · ${formatDatum(spiel.datum)}` : ""}` : ""}</div>
            <h1 className="pl-h1">Packliste</h1>
            <div className="pl-sub">
              Antippen, was gepackt ist. Der Planer bucht die ältesten Beutel und sagt, in welche Kiste sie gehören.
              {aktiveKiste ? ` Positionen ohne Etikett kommen in ${kisteTitel(aktiveKiste)}.` : ""}
            </div>
          </div>
          <div className="pl-actions"><Button onClick={zumScannen}>Scannen</Button></div>
        </header>
        {fehler ? <Notice role="alert" title="Nicht geladen">{fehler}</Notice> : null}
        {wartet ? <Notice role="alert" tone="warn" title={wartet}>Die Stufe lässt sich erst abschliessen, wenn alles gesendet ist. <span className="pl-actions"><Button onClick={() => void senden()}>Jetzt senden</Button></span></Notice> : null}
        {ergebnis ? <Notice role="status" tone={tonVon(ergebnis.farbe)} title={ergebnis.meldung}>{ergebnis.hinweise?.map((h) => h.text).join(" ") || null}</Notice> : null}

        <div className="pl-list-row" title={fortschritt?.herleitung ?? undefined}>
          <span className="pl-lead pl-mono">{fortschrittText(fortschritt)}</span>
          <span className="pl-progress" role="progressbar" aria-label="Packliste erledigt" aria-valuemin={0} aria-valuemax={fortschritt?.positionen ?? 0} aria-valuenow={fortschritt?.erledigt ?? 0}>
            <span className="pl-progress__bar" style={{ width: `${fortschrittBreite(fortschritt)}%` }} />
          </span>
        </div>
        {fortschritt?.herleitung ? <p className="pl-small">{fortschritt.herleitung}</p> : null}

        <SegmentedControl
          label="Anzeigen"
          value={listeFilter}
          onChange={(v) => setListeFilter(v as "offen" | "alle")}
          options={[{ value: "offen", label: "Noch offen" }, { value: "alle", label: "Alle" }]}
        />

        {stand === null ? (
          fehler ? null : <Skeleton variant="karte" label="Packliste wird geladen" />
        ) : gruppen.length ? (
          gruppen.map((g) => (
            <section key={g.titel}>
              <h2 className="pl-section-title">{g.titel} · {g.total - g.offen} von {g.total}</h2>
              {packbar(g.positionen).length > 1 ? (
                <div className="pl-actions">
                  <Button disabled={hakt !== null} ariaLabel={`${g.titel}: alles gepackt`} onClick={() => setAllesFrage({ titel: g.titel, positionen: packbar(g.positionen) })}>
                    {hakt === g.titel ? "Wird gebucht …" : "Alles gepackt"}
                  </Button>
                </div>
              ) : null}
              {gepackt?.ort === g.titel ? <GepacktHinweis antwort={gepackt.antwort} arbeitet={hakt !== null} onZurueck={(v) => void packenZurueck(v)} /> : null}
              {g.positionen.map((p) => {
                const klassen = ["pl-pass", p.erledigt ? "pl-pass--erledigt" : "", p.position === hervor ? "pl-pass--aktiv" : ""].filter(Boolean).join(" ");
                const menge = p.art === "beutel" ? null : formatMengeLesbar(p.soll, p.einheit);
                return (
                  <Fragment key={p.position}>
                  <div className={klassen} title={p.herleitung ?? undefined}>
                    <div className="pl-pass__haken">
                      <label className="pl-pass__kaestchen">
                        <input
                          type="checkbox"
                          checked={!!p.erledigt}
                          // Beutel: der Tipp bucht sie in Kisten. Zurück geht es über «Rückgängig» oder Auspacken auf der Packliste.
                          disabled={hakt !== null || (p.art === "beutel" && (!!p.erledigt || p.soll === null))}
                          aria-label={p.art === "beutel" ? `${p.name} gepackt` : `${p.name} abhaken`}
                          onChange={(e) => void (p.art === "beutel" ? packen(p.position ?? "", [p]) : positionUmschalten(p, e.target.checked))}
                        />
                      </label>
                      <span className="pl-pass__text">
                        <span className="pl-pass__name">{p.name}</span>
                        <span className="pl-pass__lager"><span>{positionText(p)}</span></span>
                        {p.art === "beutel" && !p.erledigt && p.soll ? (
                          <span className="pl-progress" role="progressbar" aria-label={`${p.name} gepackt`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={p.prozent ?? 0}>
                            <span className="pl-progress__bar" style={{ width: `${p.prozent ?? 0}%` }} />
                          </span>
                        ) : null}
                      </span>
                      {menge ? <span className="pl-pass__menge">{menge}</span> : <span className="pl-pass__menge">{p.art === "beutel" ? <StatusPill status={standText(p.status).pill}>{standText(p.status).text}</StatusPill> : null}</span>}
                    </div>
                  </div>
                  {gepackt && gepackt.ort === p.position ? <GepacktHinweis antwort={gepackt.antwort} arbeitet={hakt !== null} onZurueck={(v) => void packenZurueck(v)} /> : null}
                  </Fragment>
                );
              })}
            </section>
          ))
        ) : (
          <EmptyState title={listeFilter === "offen" && stand.positionen.length ? "Alles gepackt" : "Keine Positionen"} text={listeFilter === "offen" && stand.positionen.length ? "Jede Position ist gepackt oder abgehakt." : "Für diesen Service steht nichts im Bedarf."} />
        )}

        {stand ? <PackStand lade={stand.lade} positionen={stand.positionen} fortschritt={stand.fortschritt} aktiv={aktiv} nurGepackt /> : null}

        {offen.some((s) => s.fehler) ? (
          <Card title="Scans mit Fehler" meta="Die Datenbank hat sie nicht gebucht. Beutel aus der Kiste nehmen oder mit Netz nochmals scannen, dann den Scan hier verwerfen.">
            <DataTable
              columns={[
                { key: "was", label: "Scan", render: (r) => <span className="pl-mono">{(r.seriennummer as string | undefined) ?? (r.code as string)}</span> },
                { key: "fehler", label: "Meldung" },
                { key: "aktion", label: <span className="pl-sr">Aktionen</span>, render: (r) => <Button ariaLabel="Scan verwerfen" onClick={async () => { await offenLoeschen(r.id as string); setOffen(await offeneLesen()); }}>Verwerfen</Button> },
              ]}
              rows={offen.filter((s) => s.fehler)}
            />
          </Card>
        ) : null}
        {gepackt?.ort === "kisten" ? <GepacktHinweis antwort={gepackt.antwort} arbeitet={hakt !== null} onZurueck={(v) => void packenZurueck(v)} /> : null}
        <p className="pl-small">Offen ist kein Fehler: Packen lässt sich auch so beenden. Den Service selbst schliesst ein Admin auf der Packliste ab.</p>
        <div className="pl-actions">
          <Button variant="primary" disabled={hakt !== null} onClick={() => void kistenFertig()}>Kisten fertig: Etiketten</Button>
          <Button onClick={zumScannen}>Scannen</Button>
          <Button disabled={offen.length > 0} onClick={() => void beenden()}>Packen beenden</Button>
          <Button href={`/packliste/?service=${spielId}`}>Zur Packliste</Button>
        </div>
        {allesFrage ? (
          <Dialog
            open
            id="alles-gepackt"
            title={`${allesFrage.titel}: alles gepackt?`}
            meta={`${formatZahl(allesFrage.positionen.length)} Positionen`}
            onClose={() => setAllesFrage(null)}
            actions={
              <>
                <Button variant="primary" onClick={() => { const a = allesFrage; setAllesFrage(null); void packen(a.titel, a.positionen); }}>Alles gepackt</Button>
                <Button onClick={() => setAllesFrage(null)}>Abbrechen</Button>
              </>
            }
          >
            <p>{allesFrage.positionen.map((p) => p.name).join(", ")}</p>
            <p className="pl-small">Gebucht werden die ältesten Beutel im Lager. Was nicht im Lager ist, bleibt offen. Mit «Rückgängig» geht alles zurück.</p>
          </Dialog>
        ) : null}
      </main>
    );
  }

  // 4. Fehlt noch: was in dieser Stufe offen ist, und der Abschluss der Stufe.
  if (ansicht === "fehlt") {
    const offeneProdukte = (stand?.zeilen ?? []).filter((z) => z.status === "offen" || z.status === "ohne_soll");
    const nichts = modus === "packen" ? !offeneProdukte.length : !fehlend.length;
    return (
      <main className="pl-main">
        <header className="pl-head">
          <div>
            <div className="pl-crumb">{spiel ? `${spiel.anlass.name} · ${spiel.name}` : ""} · {stufenTitel}</div>
            <h1 className="pl-h1">{modus === "aufladen" ? "Gepackt und Soll" : "Fehlt noch"}</h1>
          </div>
          <div className="pl-actions"><Button onClick={() => setAnsicht("scan")}>Zurück zum Scannen</Button></div>
        </header>
        {wartet ? <Notice role="alert" tone="warn" title={wartet}>Die Stufe lässt sich erst abschliessen, wenn alles gesendet ist. <span className="pl-actions"><Button onClick={() => void senden()}>Jetzt senden</Button></span></Notice> : null}
        {offen.some((s) => s.fehler) ? (
          <Card title="Scans mit Fehler" meta="Die Datenbank hat sie nicht gebucht. Beutel aus der Kiste nehmen oder mit Netz nochmals scannen, dann den Scan hier verwerfen.">
            <DataTable
              columns={[
                { key: "was", label: "Scan", render: (r) => <span className="pl-mono">{(r.seriennummer as string | undefined) ?? (r.code as string)}</span> },
                { key: "fehler", label: "Meldung" },
                { key: "aktion", label: <span className="pl-sr">Aktionen</span>, render: (r) => <Button ariaLabel="Scan verwerfen" onClick={async () => { await offenLoeschen(r.id as string); setOffen(await offeneLesen()); }}>Verwerfen</Button> },
              ]}
              rows={offen.filter((s) => s.fehler)}
            />
          </Card>
        ) : null}
        {temperaturOffen ? (
          <Notice role="status" title={temperaturOffen}>
            Formular F 5.4: pro Transportart eine Kiste messen (Stichprobe). Kiste scannen, dann «Temperatur messen».
          </Notice>
        ) : null}
        {modus === "aufladen" ? null : <Card title={modus === "packen" ? "Produkte, die noch fehlen" : `Kisten, Rollwagen und Paletten, die noch nicht ${modus === "verladen" ? "verladen" : modus === "kontrolle" ? "kontrolliert" : "angekommen"} sind`} meta={stand ? undefined : "Stand nicht geladen"}>
          {nichts ? (
            <p className="pl-muted">{stand ? "Nichts offen." : "Ohne Netz und ohne geladenen Stand."}</p>
          ) : modus === "packen" ? (
            <DataTable
              columns={[
                { key: "produkt", label: "Produkt", subKey: "produkt_code" },
                { key: "soll", label: "Soll", numeric: true, render: (r) => formatMengeLesbar(r.soll as number | null, r.einheit as string) },
                { key: "ist", label: "Ist", numeric: true, render: (r) => formatMengeLesbar(r.ist as number, r.einheit as string) },
                { key: "status", label: "Stand", render: (r) => (r.status === "ohne_soll" ? "[Menge]" : <StatusPill status="info">{standText(r.status as string).text}</StatusPill>) },
              ]}
              rows={offeneProdukte.map((z) => ({ ...z, id: `${z.produkt_id}-${z.einheit}` }))}
            />
          ) : (
            <DataTable
              columns={[
                { key: "laufnummer", label: "Kiste", subKey: "code", render: (r) => kisteTitel(r as { laufnummer: number; gebinde_art?: string | null }) },
                { key: "produkt", label: "Inhalt", render: (r) => (r.traeger ? `${stand?.vorrat.kisten.filter((k) => k.auf_traeger === r.code).length ?? 0} Kisten darauf` : (r.produkt as string | null) ?? "leer") },
                { key: "beutel", label: "Beutel", numeric: true, render: (r) => formatZahl(r.beutel as number) },
                { key: "zustand", label: "Zustand", render: (r) => kistenZustand(r.zustand as string).text },
              ]}
              rows={fehlend.map((k) => ({ ...k, id: k.code }))}
            />
          )}
          <p className="pl-small">«Fehlt noch» ist kein Fehler: Die Stufe lässt sich auch so beenden. {begriff(spiel).wort === "Spiel" ? "Das Spiel" : "Den Anlass"} selbst schliesst ein Admin auf der Packliste ab.</p>
        </Card>}
        {stand ? <PackStand lade={stand.lade} positionen={stand.positionen} fortschritt={stand.fortschritt} kontrolle={modus === "kontrolle"} aktiv={traegerAktiv} /> : null}
        <div className="pl-actions">
          <Button variant="primary" disabled={offen.length > 0} onClick={() => void beenden()}>{`${stufenTitel} beenden`}</Button>
          <Button href={`/packliste/?service=${spielId}`}>Zur Packliste</Button>
        </div>
      </main>
    );
  }

  // 3. Scannen (und 5. Nachschlagen): Kamera offen, die Fläche trägt das letzte Ergebnis.
  const zaehler =
    modus === "packen"
      ? `${aktiveKiste ? `${kisteTitel(aktiveKiste)} · ${formatZahl(aktiveKiste.beutel + wartend)} Beutel` : "Keine Kiste"}${stand?.fortschritt ? ` · ${fortschrittText(stand.fortschritt)}` : ""}`
      : modus === "aufladen"
        ? `${aktiverTraeger ? `${kisteTitel(aktiverTraeger)} · ${ladeInhalt(aktiverTraeger)} · ${gewichtTraeger(aktiverTraeger)}${aktiverTraeger.eingerollt_am ? " · eingerollt" : ""}${aktiverTraeger.standort ? ` · ${aktiverTraeger.standort}` : ""}` : "Kein Rollwagen, keine Palette"}${temperaturOffen ? ` · ${temperaturOffen}` : ""}`
      : kistenStufe && stand
        ? (() => {
            const alle = stand.vorrat.kisten.filter((k) => k.zustand !== "aufgeloest");
            const kisten = alle.filter((k) => !k.traeger);
            const traeger = alle.filter((k) => k.traeger);
            const offenK = fehlend.filter((k) => !k.traeger).length;
            const offenT = fehlend.filter((k) => k.traeger).length;
            return `${formatZahl(kisten.length - offenK)} von ${formatZahl(kisten.length)} Kisten${traeger.length && kistenStufe !== "kontrolle" ? ` · ${formatZahl(traeger.length - offenT)} von ${formatZahl(traeger.length)} Rollwagen und Paletten` : ""}${temperaturOffen ? ` · ${temperaturOffen}` : ""}`;
          })()
        : modus === "rueckschub" && rueck
          ? fortschrittText(rueckschubStand(rueck))
          : modus === "etiketten"
            ? `${etikettenText(loeschListe.length)} vorgemerkt`
            : "";
  const bereit =
    modus === "packen" ? (aktiveKiste ? "Beutel scannen" : "Etikett einer Kiste scannen")
      : modus === "nachschlagen" ? "Beutel oder Kiste scannen"
        : modus === "aufladen" ? (aktiverTraeger ? `Kiste für ${kisteTitel(aktiverTraeger)} scannen` : "Etikett eines Rollwagens oder einer Palette scannen")
        : modus === "kontrolle" ? "Kontrollierte Kiste scannen"
        : modus === "rueckschub" ? "Zurückgekommenen Beutel scannen"
        : modus === "etiketten" ? "Etikett eines nicht produzierten Beutels scannen"
          : "Kiste scannen";

  return (
    <ScanFlaeche
      tone={ergebnis ? TON[ergebnis.farbe] : "neutral"}
      label={`${stufenTitel} scannen`}
      kopf={
        <>
          <span>{modus === "etiketten" ? "Lager" : spiel?.name ?? ""} · {stufenTitel}</span>
          <span>{zaehler}</span>
        </>
      }
      titel={ergebnis ? ergebnis.meldung : bereit}
      text={
        <>
          {aktiveKiste?.produkt && modus === "packen" ? <span>In der Kiste: {aktiveKiste.produkt}. </span> : null}
          {modus === "packen" && aktiveKiste && kannMischenWaehlen(aktiveKiste) ? <span>{aktiveKiste.gemischt ? "Gemischt: verschiedene Produkte erlaubt. " : "Sortenrein: nur ein Produkt. "}</span> : null}
          {modus === "packen" && aktiveLade && istTraeger(aktiveLade) ? <span>{kisteTitel(aktiveLade)}: {gewichtTraeger(aktiveLade)}. </span> : null}
          {modus === "packen" && hervorPosition ? <span>{hervorPosition.name}: {positionText(hervorPosition)}. </span> : null}
          {(modus === "packen" || modus === "aufladen") && stand ? <span>{offenKurz(stand.positionen)} </span> : null}
          {wartet ? <strong>{wartet}. </strong> : null}
          {kameraHinweis}
        </>
      }
      hinweise={ergebnis?.hinweise?.map((h) => h.text)}
      actions={
        <>
          {modus === "rueckschub" && frage ? (
            <>
              <Button variant="primary" onClick={() => void rueckschub(frage.seriennummer, false)}>Noch gefroren</Button>
              <Button onClick={() => void rueckschub(frage.seriennummer, true)}>{frage.hotFill ? "Aufgetaut (Hot-Fill)" : "Aufgetaut: entsorgen"}</Button>
            </>
          ) : null}
          {ergebnis?.bestaetigung && ergebnis.seriennummer ? <Button variant="primary" onClick={() => void verarbeiten(ergebnis.seriennummer as string, true)}>Trotzdem einpacken</Button> : null}
          {transportStufe && modus !== "aufladen" && ergebnis?.kiste?.code ? (
            <Button variant={temperaturOffen ? "primary" : "secondary"} ariaLabel={`Temperatur Kiste ${ergebnis.kiste.laufnummer} messen`} onClick={() => setMessen(ergebnis.kiste ?? null)}>
              Temperatur messen
            </Button>
          ) : null}
          {modus === "aufladen" ? (
            <>
              {letzteKiste ? (
                <>
                  <Button variant={temperaturOffen ? "primary" : "secondary"} ariaLabel={`Temperatur Kiste ${letzteKiste.laufnummer} messen`} onClick={() => setMessen(letzteKiste)}>Temperatur messen</Button>
                  <Button ariaLabel={`Kiste ${letzteKiste.laufnummer} abladen`} onClick={() => void traegerAktion("abladen")}>Abladen</Button>
                </>
              ) : null}
              {aktiverTraeger?.gebinde_art === "palette" ? (
                aktiverTraeger.eingerollt_am ? (
                  <Button onClick={() => setOeffnenGrund((g) => (g === null ? "" : null))}>Palette öffnen</Button>
                ) : (
                  <Button variant="primary" ariaLabel={`${kisteTitel(aktiverTraeger)} fertig und eingerollt, Etikett drucken`} onClick={() => void traegerAktion("einrollen")}>Fertig, eingerollt</Button>
                )
              ) : null}
              {standortCode ? <Button onClick={() => setStandortWahl((w) => (w === null ? standortJetzt?.standort_id ?? "" : null))}>Standort</Button> : null}
              {offeneTraeger.length ? <Button onClick={() => setWahlOffen((v) => !v)}>Palette wählen</Button> : null}
              <Button onClick={() => void traegerAnlegen("rollwagen")}>Neuer Rollwagen</Button>
              <Button onClick={() => void traegerAnlegen("palette")}>Neue Palette</Button>
            </>
          ) : null}
          {modus === "etiketten" && loeschListe.length ? (
            <Button variant="primary" disabled={loescht} onClick={() => setLoeschFrage(true)}>{`${etikettenText(loeschListe.length)} löschen`}</Button>
          ) : null}
          {kamera?.licht ? <Button onClick={() => kamera.licht?.(!licht).then(() => setLicht(!licht), () => {})}>{licht ? "Licht aus" : "Taschenlampe"}</Button> : null}
          <Button onClick={() => setVonHand((v) => !v)}>Code eingeben</Button>
          {modus === "packen" ? <Button onClick={() => setNeueKiste((v) => !v)}>Neue Kiste</Button> : null}
          {modus === "packen" && aktiveKiste && !aktiveKiste.traeger && aktiveKiste.zustand === "offen" ? (
            <Button ariaLabel={`${kisteTitel(aktiveKiste)} voll, Etikett drucken`} onClick={() => void voll(aktiveKiste.code)}>Kiste voll</Button>
          ) : null}
          {modus === "packen" && offeneKisten.length ? <Button onClick={() => setWahlOffen((v) => !v)}>Kiste wählen</Button> : null}
          {modus === "packen" && aktiveKiste && kannMischenWaehlen(aktiveKiste) ? (
            <Button ariaLabel={aktiveKiste.gemischt ? `${kisteTitel(aktiveKiste)} sortenrein machen` : `${kisteTitel(aktiveKiste)} gemischt packen`} onClick={() => void mischenUmschalten(aktiveKiste.code, !aktiveKiste.gemischt)}>
              {aktiveKiste.gemischt ? "Sortenrein" : "Gemischt"}
            </Button>
          ) : null}
          {modus === "packen" && aktiveKiste && !aktiveKiste.traeger && !aktiveKiste.beipack_zu_code && aktiveKiste.zustand === "offen" ? (
            <Button ariaLabel={`Beipack zu ${kisteTitel(aktiveKiste)} anlegen`} onClick={() => void beipackAnlegen()}>Beipack</Button>
          ) : null}
          {modus === "packen" && standortCode ? (
            <Button ariaLabel={`Standort von ${aktiveKiste ? kisteTitel(aktiveKiste) : "Kiste"}`} onClick={() => setStandortWahl((w) => (w === null ? standortJetzt?.standort_id ?? "" : null))}>Standort</Button>
          ) : null}
          {scanModus || modus === "aufladen" ? (
            <Button onClick={() => { setAnsicht("fehlt"); void standLaden(spielId); }}>{modus === "packen" ? "Packliste" : "Liste"}</Button>
          ) : modus === "rueckschub" ? (
            <Button onClick={() => { setAnsicht("fehlt"); void rueckLaden(spielId); }}>Liste</Button>
          ) : modus === "etiketten" ? (
            <Button onClick={() => setAnsicht("fehlt")}>Liste</Button>
          ) : (
            <Button onClick={() => setModus(null)}>Zurück</Button>
          )}
        </>
      }
    >
      <video ref={videoRef} aria-label="Kamerabild" />
      {loeschDialog}
      {messen && transportStufe ? (
        <TransportMessen
          key={messen.code}
          kiste={messen}
          service={spielId}
          stufe={transportStufe}
          onClose={() => setMessen(null)}
          onErfasst={(a) => {
            zeigen({ ergebnis: "temperatur", farbe: a.farbe, meldung: a.meldung, kiste: messen });
            void standLaden(spielId);
          }}
        />
      ) : null}
      {modus === "rueckschub" && frage?.hotFill ? (
        <div className="pl-scan__eingabe">
          <TextField id="scannen-auftautag" type="date" label="Aufgetaut am (20 Tage ab diesem Tag)" value={auftauTag} onChange={(e) => setAuftauTag(wert(e))} hint="Vorschlag: Tag des Services" />
        </div>
      ) : null}
      {modus === "aufladen" && oeffnenGrund !== null ? (
        <form className="pl-scan__eingabe pl-stack" onSubmit={(e) => { e.preventDefault(); void traegerAktion("oeffnen"); }}>
          <TextField id="scannen-oeffnen-grund" label="Grund für das Öffnen der Palette" value={oeffnenGrund} onChange={(e) => setOeffnenGrund(wert(e))} hint="Steht im Protokoll der Palette, z.B. «Kiste nachgeladen»" />
          <div className="pl-actions">
            <Button variant="primary" type="submit" disabled={!oeffnenGrund.trim()}>Öffnen</Button>
            <Button onClick={() => setOeffnenGrund(null)}>Abbrechen</Button>
          </div>
        </form>
      ) : null}
      {standortCode && standortWahl !== null ? (
        <form className="pl-scan__eingabe pl-stack" onSubmit={(e) => { e.preventDefault(); void standortSetzen(standortCode, standortWahl); }}>
          <Select
            id="scannen-standort"
            label={`Standort von ${standortJetzt ? kisteTitel(standortJetzt) : standortCode}`}
            value={standortWahl}
            onChange={setStandortWahl}
            hint="Wo die Kiste, die Palette oder der Rollwagen jetzt steht. Freiwillig, kommt nicht aufs Etikett."
            options={lagerortOptionen(lagerorte ?? [], [], standortWahl || null).map((o) => (o.value ? o : { ...o, label: "Kein Standort" }))}
          />
          <div className="pl-actions">
            <Button variant="primary" type="submit">Speichern</Button>
            <Button onClick={() => setStandortWahl(null)}>Abbrechen</Button>
          </div>
        </form>
      ) : null}
      {wahlOffen && (modus === "packen" || modus === "aufladen") ? (
        <div className="pl-scan__eingabe pl-stack">
          <Select
            id="scannen-wahl"
            label={modus === "packen" ? "Offene Kiste weiter beladen" : "Palette oder Rollwagen weiter beladen"}
            value=""
            onChange={(code) => {
              if (!code) return;
              setWahlOffen(false);
              if (modus === "packen") {
                const k = offeneKisten.find((x) => x.code === code);
                setAktiv(code);
                zeigen({ ergebnis: "kiste", farbe: "gruen", meldung: `${k ? kisteTitel(k) : code} gewählt. Jetzt Beutel scannen.` });
              } else {
                const t = offeneTraeger.find((x) => x.code === code);
                setTraegerAktiv(code);
                setLetzteKiste(null);
                zeigen({ ergebnis: "traeger", farbe: "gruen", meldung: `${t ? `${kisteTitel(t)} gewählt (${ladeInhalt(t)})` : code}. Jetzt Kisten scannen.` });
              }
            }}
            hint="Ohne Scan: das Etikett kommt erst, wenn sie voll ist."
            options={[
              { value: "", label: "Bitte wählen" },
              ...(modus === "packen"
                ? offeneKisten.map((k) => ({ value: k.code, label: `${kisteTitel(k)} · ${k.produkt ?? "leer"} · ${formatZahl(k.beutel)} Beutel` }))
                : offeneTraeger.map((t) => ({ value: t.code ?? "", label: `${kisteTitel(t)} · ${ladeInhalt(t)}${t.eingerollt_am ? " · eingerollt" : ""}` }))),
            ]}
          />
          <div className="pl-actions"><Button onClick={() => setWahlOffen(false)}>Abbrechen</Button></div>
        </div>
      ) : null}
      {vonHand || neueKiste ? (
        <div className="pl-scan__eingabe">
          {neueKiste ? (
            <div className="pl-stack">
              <Select id="scannen-gebinde" label="Gebinde der neuen Kiste (IFCO, Kühlbox oder Rollwagen)" value={gebindeWahl || (packGebinde.length === 1 ? packGebinde[0].id : "")} onChange={setGebindeWahl} options={[{ value: "", label: "Bitte wählen" }, ...packGebinde.map((g) => ({ value: g.id, label: g.name }))]} />
              <div className="pl-actions">
                <Button variant="primary" onClick={() => void kisteAnlegen()}>Kiste anlegen</Button>
                <Button onClick={() => setNeueKiste(false)}>Abbrechen</Button>
              </div>
            </div>
          ) : (
            <form
              className="pl-stack"
              onSubmit={(e) => {
                e.preventDefault();
                if (!eingabe.trim()) return;
                void verarbeiten(eingabe);
                setEingabe("");
              }}
            >
              <TextField id="scannen-code" label="Code von Hand" code value={eingabe} onChange={(e) => setEingabe(wert(e))} autoComplete="off" hint="Seriennummer unter dem QR-Code oder Code der Kiste" />
              <div className="pl-actions">
                <Button variant="primary" type="submit" disabled={!eingabe.trim()}>Prüfen</Button>
                <Button onClick={() => setVonHand(false)}>Zur Kamera</Button>
              </div>
            </form>
          )}
        </div>
      ) : null}
    </ScanFlaeche>
  );
}
