"use client";

import { useEffect, useState } from "react";
import { usePatisserie } from "@/components/Patisserie";
import { DataTable } from "@/lib/planer";
import { merken, useGemerkt } from "@/lib/zwischenspeicher";
import { supabase } from "@/lib/supabase";
import { formatDatum } from "@/lib/format";
import { nachPosten, tagKurz, type PostenWahl } from "@/lib/tagesliste";
import type { Database } from "@/lib/database.types";

type Spaeter = Database["public"]["Functions"]["heute_spaeter"]["Returns"][number];

/**
 * Was auf der Liste noch fehlt, weil es erst später nötig ist (23.12.2026): zugeklappt unter der Liste, damit nichts
 * vergessen geht. Vorziehen geht über die Vorausplanung. Lädt nach der Liste; schlägt es fehl, bleibt der Hinweis weg.
 */
export function HeuteSpaeter({ tag, posten, bereit }: { tag: string; posten: PostenWahl; bereit: boolean }) {
  const [geladen, setGeladen] = useState<{ tag: string; zeilen: Spaeter[] } | null>(null);
  const patisserie = usePatisserie().kennung.komponenten;

  const merkname = `heute.spaeter|${tag}`;
  useGemerkt<Spaeter[]>(bereit ? merkname : null, (g) => setGeladen((alt) => (alt?.tag === tag ? alt : { tag, zeilen: g })));
  useEffect(() => {
    if (!bereit) return;
    let ab = false;
    merken(
      merkname,
      Promise.resolve(supabase.rpc("heute_spaeter", { p_tag: tag })).then((r) => {
        if (r.error) throw r.error;
        return r.data ?? [];
      }),
    ).then(
      (zeilen) => !ab && setGeladen({ tag, zeilen }),
      () => undefined,
    );
    return () => {
      ab = true;
    };
  }, [tag, bereit, merkname]);

  const zeilen = geladen?.tag === tag ? nachPosten(geladen.zeilen, posten, patisserie) : [];
  if (!zeilen.length) return null;
  return (
    <details className="pl-details pl-print-hide">
      <summary>
        Erst später nötig: {zeilen.length} {zeilen.length === 1 ? "Produktion" : "Produktionen"} ab {tagKurz(zeilen[0].faellig_am)}
      </summary>
      <p className="pl-small">
        Sie erscheinen auf der Liste am spätesten Tag. Vorziehen und verteilen: <a href="/produktion/vorausplanung/">Vorausplanung öffnen</a>
      </p>
      <DataTable
        columns={[
          { key: "name", label: "Produktion" },
          { key: "menge", label: "Menge der Welle" },
          { key: "spaetestens", label: "Spätestens" },
          { key: "bedarf", label: "Erster Bedarf" },
        ]}
        rows={zeilen.map((z) => ({ id: `${z.saison_id}|${z.komponente_id}|${z.welle_nr}`, name: z.komponente, menge: z.menge, spaetestens: formatDatum(z.faellig_am), bedarf: formatDatum(z.bedarf_am) }))}
      />
    </details>
  );
}
