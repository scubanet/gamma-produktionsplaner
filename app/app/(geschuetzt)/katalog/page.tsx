"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Card, DataTable, ItemList, Notice, Select, StatusPill, TextField, Skeleton, EmptyState } from "@/lib/planer";
import { merken, useGemerkt } from "@/lib/zwischenspeicher";
import { supabase } from "@/lib/supabase";
import { formatZahl } from "@/lib/format";
import { haltbarkeitText, leerAnzeige, type Zuteilung } from "@/lib/systemzuteilung";
import {
  gruppieren, mengeText, suchen, warenkostenText,
  type Gericht, type GerichtKomponente, type Quantum, type Warenkosten,
} from "@/lib/katalog";
import { fehlerText } from "@/lib/fehler";
import { alleSeiten } from "@/lib/seiten";
import { useStufe } from "@/components/Anmeldung";
import { darf } from "@/lib/stufe";
import { Seitenzweck } from "@/components/Seitenzweck";
import { PatisserieHinweis, usePatisserie } from "@/components/Patisserie";
import { istPatisserieGericht, ohnePatisserie } from "@/lib/patisserie";

type Daten = {
  gerichte: Gericht[];
  komponenten: GerichtKomponente[];
  zuteilung: Map<string, Zuteilung>;
  warenkosten: Map<string, Warenkosten>;
  quantum: Quantum[];
  angebotsformen: { code: string; name: string }[];
  einheiten: Map<string, string>;
  kategorien: string[];
  kollektion: string;
};

const STATUS_PILL: Record<string, "ok" | "warn" | "info"> = { ok: "ok", offen: "warn", Zukauf: "info" };

async function laden(preise: boolean): Promise<Daten> {
  // Gerichte, Verknüpfungen und Komponenten gehen gegen 1000 Zeilen (Grenze pro Abfrage): seitenweise laden.
  const [gerichte, komponenten, zuteilung, warenkosten, q, a, m, k, ko] = await Promise.all([
    alleSeiten((von, bis) => supabase.from("gericht_katalog").select("id, code, name, kategorie, gang, mengentyp, quelle_zeile").order("id").range(von, bis)),
    alleSeiten((von, bis) => supabase.from("gericht_komponente").select("gericht_id, reihenfolge, komponente_id, bezeichnung, verweis_kategorie, menge_pro_portion").order("gericht_id").order("reihenfolge").range(von, bis)),
    alleSeiten((von, bis) => supabase.from("komponente_zuteilung").select("*").order("id").range(von, bis)),
    preise ? alleSeiten((von, bis) => supabase.from("gericht_warenkosten").select("*").order("gericht_id").range(von, bis)) : Promise.resolve([]),
    supabase.from("quantum").select("*"),
    supabase.from("angebotsform").select("code, name").order("reihenfolge"),
    supabase.from("mengentyp").select("code, einheit"),
    supabase.from("kategorie").select("code").order("reihenfolge"),
    supabase.from("kollektion").select("name").order("stand", { ascending: false }).limit(1),
  ]);
  for (const x of [q, a, m, k, ko]) if (x.error) throw x.error;
  return {
    gerichte,
    komponenten,
    zuteilung: new Map(zuteilung.map((x) => [x.id ?? "", x])),
    warenkosten: new Map(warenkosten.map((x) => [x.gericht_id ?? "", x])),
    quantum: q.data ?? [],
    angebotsformen: a.data ?? [],
    einheiten: new Map((m.data ?? []).map((x) => [x.code, x.einheit])),
    kategorien: (k.data ?? []).map((x) => x.code),
    kollektion: ko.data?.[0]?.name ?? "[Kollektion]",
  };
}

function Katalogansicht() {
  const router = useRouter();
  const preise = darf(useStufe(), "preise");
  const gewaehlt = useSearchParams().get("g");
  const [daten, setDaten] = useState<Daten | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [suche, setSuche] = useState("");
  const [kategorie, setKategorie] = useState("");

  useGemerkt<Daten>(`katalog|${preise}`, (g) => setDaten((alt) => alt ?? g));
  useEffect(() => {
    merken(`katalog|${preise}`, laden(preise)).then(setDaten, (e: Error) => setFehler(fehlerText(e)));
  }, [preise]);

  const { zeigen, komponente: patKomponente } = usePatisserie();
  const sichtbar = useMemo(() => {
    if (!daten) return [];
    const teile = new Map<string, (string | null)[]>();
    for (const k of daten.komponenten) teile.set(k.gericht_id, [...(teile.get(k.gericht_id) ?? []), k.komponente_id]);
    return ohnePatisserie(daten.gerichte, zeigen, (g) => istPatisserieGericht(g, teile.get(g.id) ?? [], patKomponente));
  }, [daten, zeigen, patKomponente]);
  const treffer = useMemo(() => suchen(sichtbar, suche, kategorie), [sichtbar, suche, kategorie]);
  const gruppen = useMemo(() => (daten ? gruppieren(treffer, daten.kategorien) : []), [daten, treffer]);
  const komponentenZahl = useMemo(() => {
    const m = new Map<string, number>();
    for (const k of daten?.komponenten ?? []) m.set(k.gericht_id, (m.get(k.gericht_id) ?? 0) + 1);
    return m;
  }, [daten]);
  const gericht = daten?.gerichte.find((g) => g.id === gewaehlt) ?? gruppen[0]?.gerichte[0] ?? null;

  const komponenten = useMemo(
    () => (daten && gericht ? daten.komponenten.filter((k) => k.gericht_id === gericht.id).sort((a, b) => a.reihenfolge - b.reihenfolge) : []),
    [daten, gericht],
  );
  const wk = gericht && daten ? warenkostenText(daten.warenkosten.get(gericht.id)) : null;
  const einheit = gericht?.mengentyp ? daten?.einheiten.get(gericht.mengentyp) ?? "[Einheit]" : "[Einheit]";

  return (
    <>
      <header className="pl-head">
        <div>
          <div className="pl-crumb">Katalog · {daten ? `${daten.kollektion} · ${formatZahl(sichtbar.length)} Gerichte` : <Skeleton variant="zahl" />}</div>
          <h1 className={gericht ? "pl-h1 pl-h1--name" : "pl-h1"}>{gericht?.name ?? "Gerichte"}</h1>
          {!gericht ? <Seitenzweck seite="/katalog/" /> : null}
        </div>
      </header>

      {fehler ? <Notice role="alert" title="Gerichte nicht geladen">{fehler}</Notice> : null}

      <PatisserieHinweis anzahl={(daten?.gerichte.length ?? 0) - sichtbar.length} was={["Gericht", "Gerichte"]} />

      <div className="pl-row">
        <div className="pl-col-side">
          <TextField id="suche" type="search" label="Gericht suchen" value={suche} onChange={(e) => setSuche((e as { target: HTMLInputElement }).target.value)} />
          <Select
            id="kategorie"
            label="Kategorie"
            value={kategorie}
            onChange={setKategorie}
            options={[{ value: "", label: "Alle Kategorien" }, ...(daten?.kategorien ?? []).map((k) => ({ value: k, label: k }))]}
          />
          {daten ? (
            treffer.length ? (
              <ItemList
                label="Gerichte"
                value={gericht?.id}
                onSelect={(id) => router.replace(`/katalog/?g=${encodeURIComponent(id)}`)}
                groups={gruppen.map((gr) => ({
                  title: gr.titel,
                  items: gr.gerichte.map((g) => ({ id: g.id, label: g.name, sub: `${g.gang ?? "[Gang]"} · ${komponentenZahl.get(g.id) ?? 0} Komponenten` })),
                }))}
              />
            ) : (
              <EmptyState title="Keine Gerichte für diese Suche" actionLabel="Filter zurücksetzen" onAction={() => { setSuche(""); setKategorie(""); }} />
            )
          ) : (
            (fehler ? <p className="pl-muted" role="status">Keine Daten.</p> : <Skeleton variant="zeile" label="Katalog wird geladen" />)
          )}
        </div>

        <div className="pl-col-main">
          {gericht && daten ? (
            <>
              <Card title={gericht.kategorie} meta={gericht.code ?? "ohne Code"}>
                <div className="pl-grid-3">
                  <div>
                    <div className="pl-label">Gang</div>
                    <div>{gericht.gang ?? "[Gang]"}</div>
                  </div>
                  <div>
                    <div className="pl-label">Mengentyp (Quantum)</div>
                    <div>{gericht.mengentyp ?? "[Mengentyp]"}</div>
                    <div className="pl-small">Einheit {einheit} pro Gast</div>
                  </div>
                  {preise ? (
                    <div>
                      <div className="pl-label">Warenkosten pro Portion</div>
                      <div className={wk?.annahme ? "pl-mono pl-assumed" : "pl-mono"}>{wk?.text}</div>
                      <div className="pl-small">{wk?.sub}</div>
                    </div>
                  ) : null}
                </div>
              </Card>

              <Card title="Komponenten" meta="Status, Produktion und Haltbarkeit aus der Systemzuteilung">
                <DataTable
                  columns={[
                    { key: "name", label: "Komponente", subKey: "verweis" },
                    { key: "status", label: "Status", render: (r) => <StatusPill status={STATUS_PILL[r.status as string] ?? "neutral"}>{r.status as string}</StatusPill> },
                    { key: "produktion", label: "Produktion" },
                    { key: "haltbarkeit", label: <span className="pl-assumed">Haltbarkeit</span>, numeric: true },
                    { key: "menge", label: "Menge / Portion", numeric: true },
                  ]}
                  rows={komponenten.map((k) => {
                    const z = k.komponente_id ? daten.zuteilung.get(k.komponente_id) : undefined;
                    return {
                      id: `${k.gericht_id}-${k.reihenfolge}`,
                      name: k.bezeichnung ?? z?.name ?? "[Komponente]",
                      verweis: k.verweis_kategorie ? `Basiskomponente aus ${k.verweis_kategorie}` : undefined,
                      status: z?.status ?? "offen",
                      produktion: z ? (z.produktion ?? []).join(", ") || leerAnzeige(z, "Produktion") : "[Produktion]",
                      haltbarkeit: z ? haltbarkeitText(z) : "[Haltbarkeit]",
                      menge: mengeText(k.menge_pro_portion),
                    };
                  })}
                />
                <p className="pl-small">
                  Menge / Portion in kg; [Menge] = nicht erfasst, die Menge ergibt sich dann aus dem Quantum.{" "}
                  <span className="pl-assumed">Haltbarkeit</span>: Annahme, noch zu bestätigen.
                </p>
              </Card>

              <Card title="Quantum pro Gast" meta={`Mengentyp ${gericht.mengentyp ?? "[Mengentyp]"}, aus dem Verkaufstool`}>
                <DataTable
                  columns={[
                    { key: "name", label: "Angebotsform" },
                    { key: "menge", label: "Menge pro Gast", numeric: true },
                  ]}
                  rows={daten.angebotsformen.map((a) => {
                    const q = daten.quantum.find((x) => x.angebotsform === a.code && x.mengentyp === gericht.mengentyp);
                    return { id: a.code, name: a.name, menge: q ? `${formatZahl(q.menge_pro_gast)} ${einheit}` : "[Quantum]" };
                  })}
                />
              </Card>
            </>
          ) : null}
        </div>
      </div>
    </>
  );
}

export default function Katalog() {
  return (
    <Suspense>
      <Katalogansicht />
    </Suspense>
  );
}
