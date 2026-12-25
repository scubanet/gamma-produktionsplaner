"use client";

import { useMemo, useState } from "react";
import { Button, Card, DataTable, Dialog, ItemList, Notice, Select, TextField, EmptyState, type DataTableColumn } from "@/lib/planer";
import { supabase } from "@/lib/supabase";
import { useBestaetigen } from "@/components/Bestaetigen";
import { RezeptLink } from "@/components/RezeptLink";
import { formatZahl, zahlDeCh } from "@/lib/format";
import { anteilAus, anteilText } from "@/lib/offerte";
import { useStufe } from "@/components/Anmeldung";
import { darf } from "@/lib/stufe";
import { dezimal, fehlerText, gerichteNachGang, komponenteAufruf, komponenteSuchen, type KomponenteForm, type KomponenteWahl, type LinieGericht, type LinieKomponente, type Menuelinie } from "@/lib/anlass";
import { gleicherName, komponentenTreffer } from "@/lib/komponenten-abgleich";
import { PatisserieHinweis, usePatisserie } from "@/components/Patisserie";
import { istDessert, istPatisserieGericht, ohnePatisserie } from "@/lib/patisserie";

export type LinieGaeste = { menuelinie_id: string | null; gaeste: number | null; herleitung: string | null; services: number | null };
export type KatalogGericht = { id: string; name: string; gang: string | null; kategorie: string };

type Bearbeitung =
  | { art: "linie"; id: string | null; text: string; fehler: string | null }
  | { art: "anteil"; gericht: LinieGericht; text: string; fehler: string | null }
  | { art: "menge"; komponente: LinieKomponente; text: string; einheit: string; fehler: string | null }
  | { art: "eigen"; text: string; gang: string; anteil: string; fehler: string | null }
  | { art: "komponente"; gericht: LinieGericht; form: KomponenteForm; suche: string; fehler: string | null };

const KOMPONENTE_LEER: KomponenteForm = { modus: "bestehend", komponenteId: "", name: "", kategorie: "", menge: "", einheit: "g" };

const wert = (e: unknown) => (e as { target: HTMLInputElement }).target.value;

export function Menuelinien({ anlassId, linien, gaeste, gerichte, komponenten, katalog, komponentenWahl, kategorien, rezeptVonKomponente, rezeptVonGericht, onGeaendert, onMeldung, onFehler }: {
  anlassId: string;
  linien: Menuelinie[];
  gaeste: LinieGaeste[];
  gerichte: LinieGericht[];
  komponenten: LinieKomponente[];
  katalog: KatalogGericht[];
  /** Komponenten der Kollektion und Kategorien für «Komponente hinzufügen». */
  komponentenWahl: KomponenteWahl[];
  kategorien: string[];
  rezeptVonKomponente: Map<string, string>;
  rezeptVonGericht: Map<string, string>;
  onGeaendert: () => Promise<void>;
  onMeldung: (text: string) => void;
  onFehler: (titel: string, text: string) => void;
}) {
  const sortiert = useMemo(() => [...linien].sort((a, b) => a.reihenfolge - b.reihenfolge), [linien]);
  const planen = darf(useStufe(), "planen");
  const [gewaehlt, setGewaehlt] = useState<string>("");
  const [fragen, rueckfrage] = useBestaetigen();
  const linie = sortiert.find((l) => l.id === gewaehlt) ?? sortiert[0] ?? null;
  const [b, setB] = useState<Bearbeitung | null>(null);
  const [offen, setOffen] = useState(false);
  const [gangFilter, setGangFilter] = useState("");
  const [suche, setSuche] = useState("");
  const [fuegtHinzu, setFuegtHinzu] = useState<string | null>(null);

  const g = linie ? gaeste.find((x) => x.menuelinie_id === linie.id) : undefined;
  const linienGerichte = linie ? gerichte.filter((x) => x.menuelinie_id === linie.id) : [];
  const { zeigen, komponente: patKomponente } = usePatisserie();
  const komponentenVon = (id: string) => komponenten.filter((k) => k.linie_gericht_id === id);
  const sichtbareGerichte = ohnePatisserie(linienGerichte, zeigen, (x) => istPatisserieGericht(x, komponentenVon(x.id).map((k) => k.komponente_id), patKomponente));
  const vorhanden = new Set(linienGerichte.map((x) => x.gericht_id));
  const gaenge = [...new Set(katalog.map((x) => x.gang).filter((x): x is string => !!x))];
  // Gänge für ein eigenes Gericht: die des Katalogs und die, die in Menülinien schon vorkommen (z.B. «Brunch»).
  const alleGaenge = [...new Set([...gaenge, ...gerichte.map((x) => x.gang)])];
  const komponenteName = new Map(komponentenWahl.map((k) => [k.id, k]));
  const s = suche.trim().toLocaleLowerCase("de-CH");
  const auswahl = ohnePatisserie(katalog, zeigen, istDessert).filter((x) => !vorhanden.has(x.id) && (!gangFilter || x.gang === gangFilter) && (!s || x.name.toLocaleLowerCase("de-CH").includes(s)));
  const ohneMenge = komponenten.filter((k) => sichtbareGerichte.some((x) => x.id === k.linie_gericht_id) && k.menge_pro_gast === null).length;

  const oeffnen = (x: Bearbeitung) => {
    setB(x);
    setOffen(true);
  };

  async function speichern() {
    if (!b) return;
    let r: { error: { message: string; code?: string } | null };
    if (b.art === "linie") {
      if (b.text.trim() === "") return setB({ ...b, fehler: "Bezeichnung eingeben, z.B. «Hauptmenü» oder «Spiel 1 und 6»." });
      r = b.id
        ? await supabase.from("menuelinie").update({ name: b.text.trim() }).eq("id", b.id)
        : await supabase.from("menuelinie").insert({ anlass_id: anlassId, name: b.text.trim(), reihenfolge: Math.max(0, ...linien.map((l) => l.reihenfolge)) + 1 });
    } else if (b.art === "anteil") {
      const a = anteilAus(b.text);
      if (a === undefined || a === null) return setB({ ...b, fehler: "Anteil: Zahl über 0 bis 100." });
      r = await supabase.from("menuelinie_gericht").update({ anteil: a }).eq("id", b.gericht.id);
    } else if (b.art === "eigen") {
      if (!linie) return;
      const a = anteilAus(b.anteil);
      if (b.text.trim() === "") return setB({ ...b, fehler: "Bezeichnung eingeben, z.B. «Boxing Day Finger Sandwiches»." });
      if (!b.gang) return setB({ ...b, fehler: "Gang wählen." });
      if (a === undefined || a === null) return setB({ ...b, fehler: "Anteil: Zahl über 0 bis 100." });
      r = await supabase.rpc("menuelinie_gericht_eigen", { p_linie: linie.id, p_bezeichnung: b.text.trim(), p_gang: b.gang, p_anteil: a });
    } else if (b.art === "komponente") {
      const x = komponenteAufruf(b.gericht.id, b.form);
      if ("fehler" in x) return setB({ ...b, fehler: x.fehler });
      r = await supabase.rpc("menuelinie_komponente_hinzufuegen", x.args);
    } else {
      const m = dezimal(b.text, 100000);
      if (m === undefined) return setB({ ...b, fehler: "Menge: Zahl ab 0 mit höchstens 2 Stellen, oder leer." });
      r = await supabase.from("menuelinie_komponente").update({ menge_pro_gast: m, einheit: b.einheit }).eq("id", b.komponente.id);
    }
    if (r.error) return setB({ ...b, fehler: fehlerText(r.error) });
    // Gleicher Name: die Datenbank verknüpft die bestehende Komponente, statt eine zweite anzulegen.
    const bestand = b.art === "komponente" && b.form.modus === "neu" ? gleicherName(b.form.name, komponentenWahl, b.form.kategorie) : undefined;
    setOffen(false);
    await onGeaendert();
    onMeldung(
      b.art === "linie" ? `Menülinie ${b.text.trim()} gespeichert.`
      : b.art === "anteil" ? `Anteil ${b.gericht.bezeichnung} gespeichert.`
      : b.art === "eigen" ? `${b.text.trim()} angelegt. Jetzt mit «Komponente» die Bestandteile und Mengen erfassen.`
      : b.art === "komponente" ? `${b.form.modus === "neu" ? b.form.name.trim() : komponenteName.get(b.form.komponenteId)?.name ?? "Komponente"} zu ${b.gericht.bezeichnung} hinzugefügt.${bestand ? ` Gibt es schon (${bestand.kategorie}): die bestehende Komponente ist verknüpft.` : b.form.modus === "neu" ? " Systemzuteilung ist noch offen." : ""}`
      : `Menge ${b.komponente.bezeichnung} gespeichert.`,
    );
  }

  async function linieLoeschen(l: Menuelinie) {
    const r = await supabase.from("menuelinie").delete().eq("id", l.id);
    if (r.error) return onFehler(`Menülinie ${l.name} nicht gelöscht`, fehlerText(r.error));
    setGewaehlt("");
    await onGeaendert();
    onMeldung(`Menülinie ${l.name} gelöscht.`);
  }

  async function gerichtEntfernen(x: LinieGericht) {
    const r = await supabase.from("menuelinie_gericht").delete().eq("id", x.id);
    if (r.error) return onFehler(`${x.bezeichnung} nicht entfernt`, fehlerText(r.error));
    await onGeaendert();
    onMeldung(`${x.bezeichnung} entfernt.`);
  }

  async function komponenteEntfernen(k: LinieKomponente) {
    const r = await supabase.from("menuelinie_komponente").delete().eq("id", k.id);
    if (r.error) return onFehler(`${k.bezeichnung} nicht entfernt`, fehlerText(r.error));
    await onGeaendert();
    onMeldung(`${k.bezeichnung} entfernt.`);
  }

  async function gerichtHinzufuegen(id: string) {
    if (!linie || fuegtHinzu) return;
    setFuegtHinzu(id);
    const r = await supabase.rpc("menuelinie_gericht_hinzufuegen", { p_linie: linie.id, p_gericht: id, p_anteil: 1 });
    await onGeaendert();
    setFuegtHinzu(null);
    if (r.error) return onFehler("Gericht nicht hinzugefügt", fehlerText(r.error));
    onMeldung(`${katalog.find((x) => x.id === id)?.name ?? "Gericht"} hinzugefügt; Mengen aus der Systemzuteilung, fehlende als [Menge].`);
  }

  const titel =
    b?.art === "linie" ? (b.id ? "Menülinie umbenennen" : "Menülinie hinzufügen")
    : b?.art === "anteil" ? `Anteil ${b.gericht.bezeichnung}`
    : b?.art === "menge" ? `Menge ${b.komponente.bezeichnung}`
    : b?.art === "eigen" ? "Eigenes Gericht"
    : b?.art === "komponente" ? `Komponente zu ${b.gericht.bezeichnung}`
    : "";
  // «Neue Komponente»: zuerst zeigen, was es unter diesem oder einem ähnlichen Namen schon gibt.
  const schonDa = b?.art === "komponente" && b.form.modus === "neu" && b.form.name.trim().length >= 3 ? komponentenTreffer(b.form.name, komponentenWahl, 5, 0.6) : [];
  const treffer = b?.art === "komponente" && b.form.modus === "bestehend" ? komponenteSuchen(komponentenWahl, b.suche) : [];

  return (
    <Card
      title="Menülinien"
      meta="Menge pro Gast je Komponente; Bedarf = Gäste der Linie × Anteil × Menge (Produktionsliste). Klick auf den Namen öffnet das Rezept."
      actions={planen ? <Button icon="plus" variant="dashed" onClick={() => oeffnen({ art: "linie", id: null, text: "", fehler: null })}>Menülinie</Button> : undefined}
    >
      {linie ? (
        <>
          <div className="pl-head">
            <Select id="linie" label="Menülinie" value={linie.id} onChange={setGewaehlt} options={sortiert.map((l) => ({ value: l.id, label: l.name }))} />
            {planen ? (
            <div className="pl-actions">
              <Button onClick={() => oeffnen({ art: "linie", id: linie.id, text: linie.name, fehler: null })}>Umbenennen</Button>
              <Button
                onClick={() =>
                  fragen(
                    g?.services
                      ? { titel: `Menülinie ${linie.name} hat noch Services`, text: `Dieser Linie sind ${g.services} Service(s) zugeordnet. Zuerst die Services unter «Services» auf eine andere Menülinie umstellen, dann lässt sich die Linie löschen.` }
                      : { titel: `Menülinie ${linie.name} löschen?`, text: `Die Linie wird mit ihren ${linienGerichte.length} Gericht(en) und allen Mengen pro Gast gelöscht. Das lässt sich nicht rückgängig machen.`, bestaetigen: "Menülinie löschen", aktion: () => linieLoeschen(linie) },
                  )
                }
              >
                Menülinie löschen
              </Button>
            </div>
            ) : null}
          </div>
          <p className="pl-small">
            Gäste dieser Linie: {g?.services ? `${formatZahl(g.gaeste ?? 0)} (${g.herleitung})` : "[Gäste] – noch keinem Service zugeordnet"}
          </p>
          {ohneMenge ? <Notice title={`${ohneMenge} Komponente(n) ohne Menge`}>In der Systemzuteilung fehlt die Menge pro Portion. {planen ? "Bitte unten mit «Menge» eintragen; bis dahin" : "Bis dahin"} zeigt die Produktionsliste für diese Komponente kein Total, sondern [Menge].</Notice> : null}

          <PatisserieHinweis anzahl={linienGerichte.length - sichtbareGerichte.length} was={["Gericht", "Gerichte"]} />
          {gerichteNachGang(sichtbareGerichte).map((gr) => (
            <div key={gr.gang}>
              <div className="pl-eyebrow">{gr.gang}</div>
              {gr.gerichte.map((x) => (
                <div key={x.id}>
                  <div className="pl-head">
                    <div>
                      <strong>{x.gericht_id && rezeptVonGericht.has(x.gericht_id) ? <RezeptLink name={x.bezeichnung} slug={rezeptVonGericht.get(x.gericht_id)} /> : x.bezeichnung}</strong>
                      <div className="pl-small">Anteil {anteilText(x.anteil)} % der Gäste{x.gericht_id ? "" : " · nicht aus dem Katalog"}</div>
                    </div>
                    {planen ? (
                    <div className="pl-actions">
                      <Button icon="plus" variant="dashed" ariaLabel={`Komponente zu ${x.bezeichnung} hinzufügen`} onClick={() => oeffnen({ art: "komponente", gericht: x, form: KOMPONENTE_LEER, suche: "", fehler: null })}>Komponente</Button>
                      <Button ariaLabel={`Anteil ${x.bezeichnung} ändern`} onClick={() => oeffnen({ art: "anteil", gericht: x, text: anteilText(x.anteil), fehler: null })}>Anteil</Button>
                      <Button ariaLabel={`${x.bezeichnung} entfernen`} onClick={() => fragen({ titel: `${x.bezeichnung} entfernen?`, text: `Das Gericht wird aus der Menülinie ${linie.name} entfernt, mit seinen Komponenten und Mengen pro Gast. Im Katalog bleibt es bestehen.`, bestaetigen: "Entfernen", aktion: () => gerichtEntfernen(x) })}>Entfernen</Button>
                    </div>
                    ) : null}
                  </div>
                  <DataTable
                    columns={([
                      {
                        key: "bezeichnung",
                        label: "Komponente",
                        render: (r) => {
                          const k = r.k as LinieKomponente;
                          return <RezeptLink name={k.bezeichnung} slug={k.komponente_id ? rezeptVonKomponente.get(k.komponente_id) : undefined} />;
                        },
                      },
                      {
                        key: "mengeText",
                        label: "Menge pro Gast",
                        numeric: true,
                      },
                      {
                        key: "aktion",
                        label: <span className="pl-sr">Aktionen</span>,
                        render: (r) => {
                          const k = r.k as LinieKomponente;
                          return (
                            <span className="pl-actions">
                              <Button ariaLabel={`Menge ${k.bezeichnung} ändern`} onClick={() => oeffnen({ art: "menge", komponente: k, text: k.menge_pro_gast?.toString() ?? "", einheit: k.einheit, fehler: null })}>
                                Menge
                              </Button>
                              <Button
                                ariaLabel={`${k.bezeichnung} aus ${x.bezeichnung} entfernen`}
                                onClick={() => fragen({ titel: `${k.bezeichnung} entfernen?`, text: `Die Komponente wird aus ${x.bezeichnung} in der Menülinie ${linie.name} entfernt. Produktionsliste und Einkauf rechnen sie danach nicht mehr. In der Systemzuteilung bleibt sie bestehen.`, bestaetigen: "Entfernen", aktion: () => komponenteEntfernen(k) })}
                              >
                                Entfernen
                              </Button>
                            </span>
                          );
                        },
                      },
                    ] as DataTableColumn[]).filter((c) => planen || c.key !== "aktion")}
                    rows={komponenten
                      .filter((k) => k.linie_gericht_id === x.id)
                      .sort((a, c) => a.reihenfolge - c.reihenfolge)
                      .map((k) => ({
                        id: k.id,
                        k,
                        bezeichnung: k.bezeichnung,
                        mengeText: k.menge_pro_gast === null ? "[Menge]" : `${zahlDeCh(k.menge_pro_gast, { maximumFractionDigits: 2 })} ${k.einheit}`,
                      }))}
                  />
                </div>
              ))}
            </div>
          ))}
          {!linienGerichte.length ? <EmptyState title="Noch keine Gerichte in dieser Linie" /> : null}

          {planen ? (
          <>
          <div className="pl-head">
            <div className="pl-eyebrow">Gericht hinzufügen</div>
            <Button icon="plus" variant="dashed" onClick={() => oeffnen({ art: "eigen", text: "", gang: alleGaenge[0] ?? "", anteil: "100", fehler: null })}>Eigenes Gericht</Button>
          </div>
          <p className="pl-small">Aus dem Katalog wählen oder, wenn es das Gericht dort nicht gibt, ein eigenes Gericht nur für diesen Anlass anlegen.</p>
          <div className="pl-grid-2">
            <Select id="gang" label="Gang" value={gangFilter} onChange={setGangFilter} options={[{ value: "", label: "Alle Gänge" }, ...gaenge.map((x) => ({ value: x, label: x }))]} />
            <TextField id="suche-gericht" type="search" label="Gericht im Katalog suchen" value={suche} onChange={(e) => setSuche(wert(e))} />
          </div>
          {auswahl.length ? (
            <ItemList
              label={`Gerichte für ${linie.name}`}
              onSelect={gerichtHinzufuegen}
              groups={[{ items: auswahl.slice(0, 30).map((x) => ({ id: x.id, label: x.name, sub: `${x.gang ?? "[Gang]"} · ${x.kategorie} · ${fuegtHinzu === x.id ? "wird hinzugefügt …" : "hinzufügen"}` })) }]}
            />
          ) : (
            <EmptyState title="Keine passenden Gerichte" />
          )}
          {auswahl.length > 30 ? <p className="pl-small">{auswahl.length - 30} weitere: Suche oder Gang eingrenzen.</p> : null}
          </>
          ) : null}
        </>
      ) : (
        <EmptyState title="Noch keine Menülinie" text={planen ? "«Menülinie» legt eine an, z.B. «Hauptmenü» oder, wenn ein Menü für mehrere Services gilt, «Spiel 1 und 6»." : undefined} />
      )}

      <Dialog
        open={offen}
        id="menuelinie-bearbeiten"
        title={titel}
        onClose={() => setOffen(false)}
        actions={
          <>
            <Button onClick={() => setOffen(false)}>Abbrechen</Button>
            <Button variant="primary" onClick={speichern}>Speichern</Button>
          </>
        }
      >
        {b ? (
          <>
            {b.art === "linie" ? (
              <TextField id="linie-name" label="Bezeichnung" value={b.text} onChange={(e) => setB({ ...b, text: wert(e), fehler: null })} />
            ) : b.art === "eigen" ? (
              <div className="pl-grid-2">
                <TextField id="eigen-name" label="Gericht" value={b.text} onChange={(e) => setB({ ...b, text: wert(e), fehler: null })} placeholder="Boxing Day Finger Sandwiches" />
                <Select id="eigen-gang" label="Gang" value={b.gang} onChange={(v) => setB({ ...b, gang: v, fehler: null })} options={alleGaenge.map((x) => ({ value: x, label: x }))} />
                <TextField id="eigen-anteil" numeric label="Anteil der Gäste in %" value={b.anteil} onChange={(e) => setB({ ...b, anteil: wert(e), fehler: null })} hint="100 = alle Gäste; bei Flying z.B. Stück pro Gast geteilt durch Anzahl Sorten" />
              </div>
            ) : b.art === "komponente" ? (
              <>
                <Select
                  id="komp-modus"
                  label="Komponente"
                  value={b.form.modus}
                  onChange={(v) => setB({ ...b, form: { ...b.form, modus: v === "neu" ? "neu" : "bestehend" }, fehler: null })}
                  options={[{ value: "bestehend", label: "bestehende aus der Systemzuteilung" }, { value: "neu", label: "neue Komponente anlegen" }]}
                />
                {b.form.modus === "bestehend" ? (
                  <>
                    <TextField id="komp-suche" type="search" label="Komponente suchen" value={b.suche} onChange={(e) => setB({ ...b, suche: wert(e), fehler: null })} hint={b.form.komponenteId ? `gewählt: ${komponenteName.get(b.form.komponenteId)?.name ?? "[Komponente]"}` : "mindestens ein Wort des Namens"} />
                    {treffer.length ? (
                      <ItemList
                        label="Gefundene Komponenten"
                        value={b.form.komponenteId}
                        onSelect={(id) => setB({ ...b, form: { ...b.form, komponenteId: id }, fehler: null })}
                        groups={[{ items: treffer.map((k) => ({ id: k.id, label: k.name, sub: k.kategorie })) }]}
                      />
                    ) : b.suche.trim() ? (
                      <p className="pl-small">Keine Komponente gefunden. Oben «neue Komponente anlegen» wählen.</p>
                    ) : null}
                  </>
                ) : (
                  <>
                  <div className="pl-grid-2">
                    <TextField id="komp-name" label="Name" value={b.form.name} onChange={(e) => setB({ ...b, form: { ...b.form, name: wert(e) }, fehler: null })} placeholder="Cranberrysauce" />
                    <Select
                      id="komp-kategorie"
                      label="Kategorie"
                      value={b.form.kategorie}
                      onChange={(v) => setB({ ...b, form: { ...b.form, kategorie: v }, fehler: null })}
                      options={[{ value: "", label: "[Kategorie wählen]" }, ...kategorien.map((k) => ({ value: k, label: k }))]}
                      hint="Produktion, Lagerung und Regeneration danach in der Systemzuteilung festlegen"
                    />
                  </div>
                  {schonDa.length ? (
                    <>
                      <p className="pl-small">Gibt es schon etwas Passendes? Antippen verwendet die bestehende Komponente.</p>
                      <ItemList
                        label="Ähnliche bestehende Komponenten"
                        onSelect={(id) => setB({ ...b, form: { ...b.form, modus: "bestehend", komponenteId: id }, suche: komponenteName.get(id)?.name ?? "", fehler: null })}
                        groups={[{ items: schonDa.map((k) => ({ id: k.id, label: k.name, sub: k.kategorie })) }]}
                      />
                    </>
                  ) : null}
                  </>
                )}
                <div className="pl-grid-2">
                  <TextField id="komp-menge" numeric label="Menge pro Gast" value={b.form.menge} onChange={(e) => setB({ ...b, form: { ...b.form, menge: wert(e) }, fehler: null })} hint="leer = noch unbekannt [Menge]" />
                  <Select
                    id="komp-einheit"
                    label="Einheit"
                    value={b.form.einheit}
                    onChange={(v) => setB({ ...b, form: { ...b.form, einheit: v }, fehler: null })}
                    options={[{ value: "g", label: "g (Total in kg)" }, { value: "ml", label: "ml (Total in l)" }, { value: "Stk", label: "Stk" }]}
                    hint="gleiche Einheit wie in den anderen Menülinien, sonst erscheint die Komponente doppelt"
                  />
                </div>
              </>
            ) : b.art === "anteil" ? (
              <TextField id="linie-anteil" numeric label="Anteil der Gäste in %" value={b.text} onChange={(e) => setB({ ...b, text: wert(e), fehler: null })} hint="z.B. 60 für Rindsentrecôte, wenn 60 % der Gäste dieses Gericht wählen" />
            ) : (
              <div className="pl-grid-2">
                <TextField id="linie-menge" numeric label="Menge pro Gast" value={b.text} onChange={(e) => setB({ ...b, text: wert(e), fehler: null })} hint="leer = noch unbekannt [Menge]" />
                <Select
                  id="linie-einheit"
                  label="Einheit"
                  value={b.einheit}
                  onChange={(v) => setB({ ...b, einheit: v, fehler: null })}
                  options={[{ value: "g", label: "g (Total in kg)" }, { value: "ml", label: "ml (Total in l)" }, { value: "Stk", label: "Stk" }]}
                  hint="gleiche Einheit wie in den anderen Menülinien, sonst erscheint die Komponente doppelt"
                />
              </div>
            )}
            {b.fehler ? <Notice role="alert" title="Nicht gespeichert">{b.fehler}</Notice> : null}
          </>
        ) : null}
      </Dialog>
      {rueckfrage}
    </Card>
  );
}
