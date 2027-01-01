"use client";

// Womit die Auslastung rechnet: Kühlgeräte und Grösse des Teams. Planer passen die Annahmen an, sobald gemessen ist.
import { useState } from "react";
import { Button, Card, Checkbox, DataTable, Dialog, Notice, TextField, type DataTableColumn } from "@/lib/planer";
import { supabase } from "@/lib/supabase";
import { dezimal, ganzzahl } from "@/lib/anlass";
import { formatZahl } from "@/lib/format";
import { fehlerText } from "@/lib/fehler";
import type { Kuehlgeraet, Team } from "@/lib/auslastung";

type Form = { g: Kuehlgeraet; kuehlen: string; minKuehlen: string; frosten: string; minFrosten: string; stunden: string; annahme: boolean; fehler: string | null };
type TeamForm = { fest: string; hoechstens: string; fehler: string | null };
const wert = (e: unknown) => (e as { target: HTMLInputElement }).target.value;
const zahl = (n: number | null) => (n === null ? "" : String(n));

export function Kapazitaet({ geraete, team, planen, onGespeichert }: { geraete: Kuehlgeraet[]; team: Team | null; planen: boolean; onGespeichert: (text: string) => void }) {
  const [f, setF] = useState<Form | null>(null);
  const [t, setT] = useState<TeamForm | null>(null);

  async function speichern() {
    if (!f) return;
    const kuehlen = dezimal(f.kuehlen), frosten = dezimal(f.frosten), stunden = dezimal(f.stunden, 24);
    const minKuehlen = ganzzahl(f.minKuehlen, 1, 1440), minFrosten = ganzzahl(f.minFrosten, 1, 1440);
    if (kuehlen === undefined || kuehlen === 0 || frosten === undefined || frosten === 0) return setF({ ...f, fehler: "Menge: Zahl über 0, oder leer für [Menge]." });
    if (!minKuehlen || !minFrosten) return setF({ ...f, fehler: "Dauer: ganze Minuten von 1 bis 1440." });
    if (!stunden) return setF({ ...f, fehler: "Stunden pro Tag: Zahl über 0 bis 24." });
    const r = await supabase.from("kuehlgeraet").update({ kg_kuehlen: kuehlen, min_kuehlen: minKuehlen, kg_frosten: frosten, min_frosten: minFrosten, stunden_pro_tag: stunden, annahme: f.annahme }).eq("code", f.g.code);
    if (r.error) return setF({ ...f, fehler: fehlerText(r.error) });
    setF(null);
    onGespeichert(`${f.g.name} gespeichert. Die Tage rechnen neu.`);
  }

  async function teamSpeichern() {
    if (!t) return;
    const fest = ganzzahl(t.fest, 1, 200), hoechstens = ganzzahl(t.hoechstens, 1, 200);
    if (!fest || !hoechstens || hoechstens < fest) return setT({ ...t, fehler: "Ganze Zahlen ab 1, höchstens nicht kleiner als fest." });
    const r = await supabase.from("team_rahmen").update({ fest, hoechstens }).eq("id", true);
    if (r.error) return setT({ ...t, fehler: fehlerText(r.error) });
    setT(null);
    onGespeichert("Team gespeichert. Die Tage rechnen neu.");
  }

  return (
    <Card
      title="Womit gerechnet wird"
      meta="Gestrichelt = Annahme. Mit gemessenen Werten ersetzen, dann stimmen die Tage genauer."
      actions={planen && team ? <Button onClick={() => setT({ fest: String(team.fest), hoechstens: String(team.hoechstens), fehler: null })}>Team ändern</Button> : undefined}
    >
      <p className="pl-small">Team Küche: {team ? `${team.fest} fest, höchstens ${team.hoechstens}` : "[Anzahl]"}. Wer nicht oder nur teilweise zählt, steht bei der Besetzung an der Person.</p>
      <DataTable
        columns={([
          { key: "name", label: "Kühlen mit" },
          { key: "kuehlen", label: "Heiss auf 5 °C" },
          { key: "frosten", label: "Kalt bis gefroren" },
          { key: "stunden", label: "Pro Tag", numeric: true },
          { key: "herleitung", label: "Herleitung", detail: true },
          { key: "aktion", label: <span className="pl-sr">Aktion</span>, printHidden: true, render: (r) => { const g = r.g as Kuehlgeraet; return <Button ariaLabel={`${g.name} ändern`} onClick={() => setF({ g, kuehlen: zahl(g.kg_kuehlen), minKuehlen: String(g.min_kuehlen), frosten: zahl(g.kg_frosten), minFrosten: String(g.min_frosten), stunden: String(g.stunden_pro_tag), annahme: g.annahme, fehler: null })}>Ändern</Button>; } },
        ] as DataTableColumn[]).filter((c) => planen || c.key !== "aktion").map((c) => (["kuehlen", "frosten", "stunden"].includes(c.key) ? { ...c, render: (r) => ((r.g as Kuehlgeraet).annahme && r[c.key] !== "–" ? <span className="pl-assumed">{r[c.key] as string}</span> : (r[c.key] as string)) } : c))}
        rows={geraete.map((g) => ({
          id: g.code,
          g,
          name: g.name,
          kuehlen: g.kg_kuehlen === null ? "[Menge]" : `${formatZahl(g.kg_kuehlen)} kg in ${g.min_kuehlen} min`,
          frosten: g.weg === "eiswasser" ? "–" : g.kg_frosten === null ? "[Menge]" : `${formatZahl(g.kg_frosten)} kg in ${g.min_frosten} min`,
          stunden: `${formatZahl(g.stunden_pro_tag, 1)} h`,
          herleitung: g.herleitung,
        }))}
      />

      <Dialog open={f !== null} id="kuehlgeraet" title={f?.g.name ?? ""} onClose={() => setF(null)} actions={<><Button onClick={() => setF(null)}>Abbrechen</Button><Button variant="primary" onClick={speichern}>Speichern</Button></>}>
        {f ? (
          <>
            <div className="pl-grid-2">
              <TextField id="kg-kuehlen" numeric label="kg pro Ladung, heiss auf 5 °C" value={f.kuehlen} onChange={(e) => setF({ ...f, kuehlen: wert(e), fehler: null })} />
              <TextField id="min-kuehlen" numeric label="Dauer in Minuten" value={f.minKuehlen} onChange={(e) => setF({ ...f, minKuehlen: wert(e), fehler: null })} />
              {f.g.weg === "blast" ? (
                <>
                  <TextField id="kg-frosten" numeric label="kg pro Ladung, kalt bis gefroren" value={f.frosten} onChange={(e) => setF({ ...f, frosten: wert(e), fehler: null })} />
                  <TextField id="min-frosten" numeric label="Dauer in Minuten (frosten)" value={f.minFrosten} onChange={(e) => setF({ ...f, minFrosten: wert(e), fehler: null })} />
                </>
              ) : null}
              <TextField id="stunden" numeric label="Stunden pro Tag in Betrieb" value={f.stunden} onChange={(e) => setF({ ...f, stunden: wert(e), fehler: null })} hint="Ladungen pro Tag × Dauer, z.B. 5 × 90 Minuten = 7.5" />
            </div>
            <Checkbox label="Noch eine Annahme, nicht gemessen" checked={f.annahme} onChange={() => setF({ ...f, annahme: !f.annahme })} />
            {f.fehler ? <Notice role="alert" title="Nicht gespeichert">{f.fehler}</Notice> : null}
          </>
        ) : null}
      </Dialog>
      <Dialog open={t !== null} id="team" title="Team Küche Hünenberg" onClose={() => setT(null)} actions={<><Button onClick={() => setT(null)}>Abbrechen</Button><Button variant="primary" onClick={teamSpeichern}>Speichern</Button></>}>
        {t ? (
          <>
            <div className="pl-grid-2">
              <TextField id="team-fest" numeric label="Festes Team" value={t.fest} onChange={(e) => setT({ ...t, fest: wert(e), fehler: null })} />
              <TextField id="team-hoechstens" numeric label="Höchstens, mit Freelancern" value={t.hoechstens} onChange={(e) => setT({ ...t, hoechstens: wert(e), fehler: null })} />
            </div>
            {t.fehler ? <Notice role="alert" title="Nicht gespeichert">{t.fehler}</Notice> : null}
          </>
        ) : null}
      </Dialog>
    </Card>
  );
}
