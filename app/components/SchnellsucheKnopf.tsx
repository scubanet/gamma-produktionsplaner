"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Button, Schnellsuche, type SchnellsucheTreffer } from "@/lib/planer";
import { suchSeiten } from "@/lib/navigation";
import { istDessert, ohnePatisserie } from "@/lib/patisserie";
import { usePatisserie } from "@/components/Patisserie";
import { trefferGruppen, type SuchAnlass, type SuchDaten, type SuchGericht, type SuchKomponente, type SuchRezept } from "@/lib/schnellsuche";
import { alleSeiten } from "@/lib/seiten";
import { spracheVerfuegbar, zuhoeren } from "@/lib/sprache";
import { supabase } from "@/lib/supabase";
import type { Stufe } from "@/lib/stufe";

// Einmal pro Sitzung geladen; eine fehlende Liste (z.B. keine Rechte) lässt nur ihre Gruppe leer.
let zwischenspeicher: Promise<Omit<SuchDaten, "seiten">> | null = null;

function laden(): Promise<Omit<SuchDaten, "seiten">> {
  const sicher = <T,>(p: Promise<T[]>) => p.catch(() => [] as T[]);
  zwischenspeicher ??= Promise.all([
    sicher(alleSeiten<SuchAnlass>((von, bis) => supabase.from("anlass").select("id, name, nummer, kunde, datum, status").order("id").range(von, bis))),
    sicher(alleSeiten<SuchRezept>((von, bis) => supabase.from("rezept").select("id, slug, name, untertitel, status, kategorie").order("id").range(von, bis))),
    sicher(alleSeiten<SuchGericht>((von, bis) => supabase.from("gericht_katalog").select("id, name, code, kategorie, gang").order("id").range(von, bis))),
    sicher(
      alleSeiten<{ id: string; name: string; kategorie: string; produkt: { nr: number | null } | null }>((von, bis) =>
        supabase.from("komponente").select("id, name, kategorie, produkt(nr)").order("id").range(von, bis),
      ),
    ).then((z): SuchKomponente[] => z.map((k) => ({ id: k.id, name: k.name, kategorie: k.kategorie, nr: k.produkt?.nr ?? null }))),
  ]).then(([anlaesse, rezepte, gerichte, komponenten]) => ({ anlaesse, rezepte, gerichte, komponenten }));
  // Schlägt alles fehl (offline), beim nächsten Öffnen nochmals versuchen.
  zwischenspeicher.then((d) => {
    if (!d.anlaesse.length && !d.rezepte.length && !d.gerichte.length && !d.komponenten.length) zwischenspeicher = null;
  });
  return zwischenspeicher;
}

const ohneAenderung = () => () => {};

const istMac = () => typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

/**
 * Knopf «Suchen» in der Kopfzeile und Cmd/Ctrl+K: springt zu Seite, Anlass, Rezept, Gericht oder Komponente
 * (Idee aus dem UI-Libraries-Guide, Entscheid Dominik 17.12.2026).
 * Das Mikrofon daneben öffnet dieselbe Suche und hört gleich zu (Entscheid Dominik 22.12.2026).
 */
export function SchnellsucheKnopf({ stufe }: { stufe: Stufe }) {
  const router = useRouter();
  const [offen, setOffen] = useState(false);
  const [suche, setSuche] = useState("");
  const [daten, setDaten] = useState<Omit<SuchDaten, "seiten"> | null>(null);
  const [kuerzel, setKuerzel] = useState("Ctrl K");
  const [hoert, setHoert] = useState(false);
  const [meldung, setMeldung] = useState<string | null>(null);
  const knopf = useRef<HTMLSpanElement>(null);
  const aufnahme = useRef<ReturnType<typeof zuhoeren> | null>(null);
  // Beim statischen Export gibt es keinen Browser: dort kein Mikrofon.
  const mitMikrofon = useSyncExternalStore(ohneAenderung, spracheVerfuegbar, () => false);

  /** Aufnahme verwerfen; was danach noch erkannt wird, zählt nicht mehr. */
  const abbrechen = useCallback(() => {
    aufnahme.current?.abbrechen();
    aufnahme.current = null;
    setHoert(false);
  }, []);
  useEffect(() => () => aufnahme.current?.abbrechen(), []);

  const sprechen = () => {
    abbrechen();
    setSuche("");
    setMeldung(null);
    setHoert(true);
    aufnahme.current = zuhoeren({
      text: setSuche,
      ende: (fehler) => {
        setHoert(false);
        setMeldung(fehler);
      },
    });
  };

  const mikrofon = () => {
    if (!hoert) return sprechen();
    // Fertig gesprochen: der letzte Text kommt noch.
    aufnahme.current?.fertig();
    setHoert(false);
  };

  const oeffnen = useCallback(() => {
    setMeldung(null);
    setSuche("");
    setKuerzel(istMac() ? "⌘K" : "Ctrl K");
    setOffen(true);
    laden().then(setDaten);
  }, []);

  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        oeffnen();
      }
    };
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  }, [oeffnen]);

  const { zeigen, komponente, rezept } = usePatisserie();
  const gruppen = useMemo(
    () =>
      trefferGruppen(
        {
          seiten: suchSeiten(stufe),
          anlaesse: daten?.anlaesse ?? [],
          rezepte: ohnePatisserie(daten?.rezepte ?? [], zeigen, (r) => rezept(r.id) || istDessert(r)),
          gerichte: ohnePatisserie(daten?.gerichte ?? [], zeigen, istDessert),
          komponenten: ohnePatisserie(daten?.komponenten ?? [], zeigen, (k) => komponente(k.id)),
        },
        suche,
        stufe,
      ),
    [daten, suche, stufe, zeigen, komponente, rezept],
  );

  const waehlen = (t: SchnellsucheTreffer, e: { metaKey: boolean; ctrlKey: boolean }) => {
    // Mit Cmd/Ctrl in einem neuen Tab, wie bei einem Link; die Suche bleibt dann offen.
    if (e.metaKey || e.ctrlKey) {
      window.open(t.href, "_blank", "noopener");
      return;
    }
    abbrechen();
    setOffen(false);
    router.push(t.href);
  };

  const schliessen = () => {
    abbrechen();
    setOffen(false);
    // Fokus zurück auf den Knopf, sonst landet er nach Escape am Seitenanfang.
    knopf.current?.querySelector("button")?.focus();
  };

  return (
    <>
      <span ref={knopf} className="pl-print-hide pl-knopfpaar">
        <Button icon="search" onClick={oeffnen} ariaLabel="Suchen (Cmd oder Ctrl + K)">
          Suchen
        </Button>
        {mitMikrofon ? (
          <Button
            icon="mic"
            ariaLabel="Suche sprechen"
            onClick={() => {
              // Zuerst zuhören: Safari erlaubt das Mikrofon nur direkt aus dem Antippen heraus.
              oeffnen();
              sprechen();
            }}
          />
        ) : null}
      </span>
      <Schnellsuche
        open={offen}
        query={suche}
        onQueryChange={(v) => {
          // Wer tippt, will nicht vom Mikrofon überschrieben werden.
          abbrechen();
          setMeldung(null);
          setSuche(v);
        }}
        mic={mitMikrofon ? { active: hoert, onToggle: mikrofon } : undefined}
        note={meldung}
        groups={gruppen}
        loading={offen && !daten && suche.trim() !== ""}
        label="Suchen"
        placeholder="Anlass, Rezept, Gericht, Komponente oder Seite"
        hint={hoert ? "Sag zum Beispiel «Rezept Gulaschsuppe», «Etiketten drucken» oder «Was muss ich heute machen?»." : `Name, Produktnummer (P0627) oder Code eingeben. Pfeiltasten wählen, Enter öffnet. Öffnen mit ${kuerzel}.`}
        emptyText={`Nichts gefunden zu «${suche.trim()}».${zeigen ? "" : " Desserts sind ausgeblendet, oben mit «Patisserie einblenden» zeigen."}`}
        onSelect={waehlen}
        onClose={schliessen}
      />
    </>
  );
}
