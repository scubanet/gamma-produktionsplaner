"use client";

// Ladeliste zum Drucken: Palettenschein (was auf jeder Palette und jedem Rollwagen steht, mit Gesamtgewicht) und
// Kistenliste für die Sicherheitskontrolle (z.B. WEF). Pro Service oder für den ganzen Anlass. Zahlen aus der View ladeliste.
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button, EmptyState, Notice, Skeleton } from "@/lib/planer";
import { supabase } from "@/lib/supabase";
import { fehlerText } from "@/lib/fehler";
import { formatDatum } from "@/lib/format";
import { type Lade } from "@/lib/packliste";
import PackStand from "@/components/packen/PackStand";

type Daten = { titel: string; lade: Lade[]; kontrolle: boolean };

async function laden(service: string, anlass: string): Promise<Daten> {
  let q = supabase.from("ladeliste").select("*").order("datum").order("reihenfolge").order("laufnummer");
  q = service ? q.eq("service_id", service) : q.eq("anlass_id", anlass);
  const r = await q;
  if (r.error) throw r.error;
  let lade = r.data ?? [];
  // Palette eines anderen Services desselben Anlasses: mitdrucken, damit der Schein vollständig ist.
  const fremd = [...new Set(lade.map((l) => l.auf_traeger_code).filter((c): c is string => !!c && !lade.some((l) => l.code === c)))];
  if (fremd.length) {
    const t = await supabase.from("ladeliste").select("*").in("code", fremd);
    if (t.error) throw t.error;
    lade = [...lade, ...(t.data ?? [])];
  }
  const erste = lade[0];
  let titel = erste ? `${erste.anlass ?? "[Anlass]"}${service ? ` · ${erste.service ?? ""}${erste.datum ? ` · ${formatDatum(erste.datum)}` : ""}` : ""}` : "";
  if (!erste) {
    const s = service
      ? await supabase.from("service").select("name, datum, anlass(name)").eq("id", service).maybeSingle()
      : await supabase.from("anlass").select("name").eq("id", anlass).maybeSingle();
    const d = s.data as unknown as { name: string; datum?: string | null; anlass?: { name: string } | null } | null;
    titel = d ? (service ? `${d.anlass?.name ?? "[Anlass]"} · ${d.name}${d.datum ? ` · ${formatDatum(d.datum)}` : ""}` : d.name) : "";
  }
  return { titel, lade, kontrolle: lade.some((l) => l.sicherheitskontrolle) };
}

function Seite() {
  const p = useSearchParams();
  const service = p.get("service") ?? "";
  const anlass = p.get("anlass") ?? "";
  const [daten, setDaten] = useState<Daten | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);

  useEffect(() => {
    if (!service && !anlass) return;
    let gilt = true;
    laden(service, anlass).then(
      (d) => gilt && setDaten(d),
      (e: Error) => gilt && setFehler(fehlerText(e)),
    );
    return () => {
      gilt = false;
    };
  }, [service, anlass]);

  return (
    <>
      <header className="pl-head">
        <div>
          <div className="pl-crumb"><a href={service ? `/packliste/?service=${service}` : "/packliste/"}>Packliste</a></div>
          <h1 className="pl-h1">{daten?.kontrolle ? "Ladeliste und Kistenliste Sicherheitskontrolle" : "Ladeliste und Palettenschein"}</h1>
          <div className="pl-sub">{daten?.titel || "Was auf jedem Rollwagen und jeder Palette steht, mit Gewicht."}</div>
        </div>
        <div className="pl-actions pl-print-hide">
          <Button icon="print" onClick={() => window.print()}>Drucken</Button>
          {service && daten?.lade[0]?.anlass_id ? <Button href={`/packliste/ladeliste/?anlass=${daten.lade[0].anlass_id}`}>Ganzer Anlass</Button> : null}
        </div>
      </header>
      {fehler ? <Notice role="alert" title="Ladeliste nicht geladen">{fehler}</Notice> : null}
      {!service && !anlass ? (
        <EmptyState title="Kein Service gewählt" text="Die Ladeliste öffnet sich von der Packliste oder den Rollwagen aus." href="/packliste/" actionLabel="Zur Packliste" />
      ) : !daten ? (
        fehler ? null : <Skeleton variant="karte" label="Ladeliste wird geladen" />
      ) : (
        <>
          <PackStand lade={daten.lade} positionen={[]} fortschritt={null} kontrolle={daten.kontrolle} nurGepackt />
          <p className="pl-small">Gewicht: Kisten mit Inhalt und Tara, beim Rollwagen und bei der Palette dazu die Tara des Ladungsträgers. Fehlt eine Tara, steht [Gewicht]; sie wird unter Stammdaten am Gebinde erfasst.</p>
        </>
      )}
    </>
  );
}

export default function Ladeliste() {
  return (
    <Suspense>
      <Seite />
    </Suspense>
  );
}
