"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { alleSeiten } from "@/lib/seiten";
import { fehlerArt, fehlerText } from "@/lib/fehler";
import {
  einreihen, ueberlagern, warteschlangeLesen, warteschlangeSchreiben,
  type Artikel, type Auftrag, type BeutelStand, type Inventur, type Zaehlung,
} from "@/lib/inventur";

/** Auftrag ohne id, Inventur und Zeit: die setzt der Hook. */
type Ohne<A> = A extends unknown ? Omit<A, "id" | "inventur" | "zeit"> : never;
export type Neu = Ohne<Auftrag>;

const senden = (a: Auftrag) => {
  switch (a.art) {
    case "beutel":
      return supabase.rpc("inventur_zaehlen", { p_inventur: a.inventur, p_lagerort: a.ort, p_produkt: a.produkt, p_einheit: a.einheit, p_inhalt: a.inhalt, p_anzahl: a.anzahl, p_zeitpunkt: a.zeit, ...(a.koch ? { p_koch: a.koch } : {}) });
    case "zukauf":
      return supabase.rpc("inventur_zukauf_zaehlen", {
        p_id: a.id, p_inventur: a.inventur, p_lagerort: a.ort, p_artikel: a.artikel as string, p_bezeichnung: a.bezeichnung, p_einheit: a.einheit,
        p_anzahl: a.anzahl, p_inhalt: a.inhalt, p_zeitpunkt: a.zeit, ...(a.koch ? { p_koch: a.koch } : {}),
      });
    case "loeschen":
      return supabase.rpc("inventur_zaehlung_loeschen", { p_id: a.ziel });
    case "scan":
      return supabase.rpc("inventur_beutel_scannen", { p_inventur: a.inventur, p_seriennummer: a.seriennummer });
  }
};

/**
 * Offene Inventur mit Bestand und Zählungen. Jede Zählung geht zuerst in die Warteschlange auf dem Gerät und von dort an die
 * Datenbank; ohne Netz bleibt sie liegen und wird nachgesendet.
 */
export function useInventur(mitArtikel: boolean) {
  const [inventur, setInventur] = useState<Inventur | null | undefined>(undefined);
  const [letzte, setLetzte] = useState<Inventur[]>([]);
  const [stand, setStand] = useState<BeutelStand[]>([]);
  const [gespeichert, setGespeichert] = useState<Zaehlung[]>([]);
  const [artikel, setArtikel] = useState<Artikel[]>([]);
  const [wartend, setWartend] = useState<Auftrag[]>([]);
  const [fehler, setFehler] = useState<string | null>(null);
  const [abgelehnt, setAbgelehnt] = useState<string[]>([]);
  const schlange = useRef<Auftrag[]>([]);
  const laeuft = useRef(false);

  const setzen = useCallback((liste: Auftrag[]) => {
    schlange.current = liste;
    setWartend(liste);
    return warteschlangeSchreiben(liste);
  }, []);

  const laden = useCallback(async () => {
    try {
      const r = await supabase.from("inventur").select("*").order("gestartet_am", { ascending: false }).limit(6);
      if (r.error) throw r.error;
      const offen = r.data.find((i) => !i.gebucht_am && !i.verworfen_am) ?? null;
      setLetzte(r.data.filter((i) => i.gebucht_am));
      if (offen) {
        const [s, z] = await Promise.all([
          alleSeiten<BeutelStand>((von, bis) => supabase.from("inventur_beutel_stand").select("*").order("produkt_id").order("einheit").order("inhalt").range(von, bis)),
          alleSeiten<Zaehlung>((von, bis) => supabase.from("inventur_zaehlung").select("id, lagerort_id, produkt_id, artikel_id, bezeichnung, einheit, anzahl, inhalt, menge").eq("inventur_id", offen.id).order("gezaehlt_am").order("id").range(von, bis)),
        ]);
        setStand(s);
        setGespeichert(z);
      }
      setInventur(offen);
      setFehler(null);
    } catch (e) {
      setFehler(fehlerText(e));
    }
  }, []);

  const nachsenden = useCallback(async () => {
    if (laeuft.current) return;
    laeuft.current = true;
    let gesendet = false;
    try {
      while (schlange.current.length) {
        const a = schlange.current[0];
        const { error } = await senden(a);
        if (error) {
          // Ohne Netz oder mit abgelaufener Sitzung bleibt die Zählung liegen; nur eine Absage der Datenbank nimmt sie heraus.
          const art = fehlerArt(error);
          const text = fehlerText(error);
          if (art === "verbindung") break;
          if (art !== "eigen" && art !== "verwendet") {
            setFehler(text);
            break;
          }
          const was = a.art === "scan" ? a.seriennummer : a.art === "loeschen" ? "Löschen" : `${a.bezeichnung}, ${a.anzahl}`;
          setAbgelehnt((l) => [...l, `${was}: ${text}`]);
        }
        gesendet = true;
        setzen(schlange.current.filter((x) => x.id !== a.id));
      }
    } finally {
      laeuft.current = false;
    }
    if (gesendet) await laden();
  }, [laden, setzen]);

  useEffect(() => {
    // Erst nach dem Aufbau der Seite: die Warteschlange liegt im Browser.
    const start = setTimeout(() => {
      setzen(warteschlangeLesen());
      void laden().then(nachsenden);
    }, 0);
    const wieder = () => void nachsenden();
    const sichtbar = () => {
      if (!document.hidden) void laden().then(nachsenden);
    };
    window.addEventListener("online", wieder);
    document.addEventListener("visibilitychange", sichtbar);
    const takt = setInterval(() => schlange.current.length && wieder(), 15000);
    return () => {
      clearTimeout(start);
      clearInterval(takt);
      window.removeEventListener("online", wieder);
      document.removeEventListener("visibilitychange", sichtbar);
    };
  }, [laden, nachsenden, setzen]);

  useEffect(() => {
    if (!mitArtikel) return;
    let gilt = true;
    alleSeiten<Artikel>((von, bis) => supabase.from("artikel").select("id, name, einheit, artikelnummer, lagerort_id").order("name").order("id").range(von, bis)).then(
      (a) => gilt && setArtikel(a),
      (e) => gilt && setFehler(fehlerText(e)),
    );
    return () => {
      gilt = false;
    };
  }, [mitArtikel]);

  const erfassen = useCallback(
    (neu: Neu) => {
      if (!inventur) return;
      const ok = setzen(einreihen(schlange.current, { ...neu, id: crypto.randomUUID(), inventur: inventur.id, zeit: new Date().toISOString() } as Auftrag));
      if (!ok) setFehler("Dieses Gerät kann nichts zwischenspeichern. Die Seite bis zum Senden nicht schliessen.");
      void nachsenden();
    },
    [inventur, nachsenden, setzen],
  );

  const eigene = useMemo(() => wartend.filter((a) => a.inventur === inventur?.id), [wartend, inventur]);
  const zaehlungen = useMemo(() => ueberlagern(gespeichert, eigene), [gespeichert, eigene]);
  return { inventur, letzte, stand, zaehlungen, artikel, wartend, fehler, setFehler, abgelehnt, abgelehntWeg: () => setAbgelehnt([]), laden, nachsenden, erfassen };
}
