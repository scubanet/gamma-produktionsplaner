"use client";

import { useEffect, useState } from "react";
import { Button, Dialog, Etikett, Notice, SegmentedControl, Select, Skeleton, TextField } from "@/lib/planer";
import { supabase } from "@/lib/supabase";
import { DruckZustand } from "@/components/DruckZustand";
import { fehlerText } from "@/lib/fehler";
import { formatDatum, formatZahl } from "@/lib/format";
import { heuteSchweiz } from "@/lib/lager";
import {
  ETIKETT_EINHEITEN, einheitHinweis, einheitWechsel, etikettEingabe, etikettFormular, kontrollHinweise, verbrauchenHerleitung, vorschauDatum, vorschauFelder, vorschauZaehler, vorschlagHinweis,
  type EtikettFormular, type EtikettGrundlage, type EtikettHaltbarkeit, type EtikettTag, type EtikettVorschlag, type Koch,
} from "@/lib/etikett";

/** Woher die Beutel kommen: eine abgehakte Zeile (Welle der Saison oder Kleinanlass) oder eine Teilmenge. */
export type EtikettHerkunft =
  | { art: "welle"; saisonId: string; welle: number }
  | { art: "anlass"; anlassId: string; anlass: string }
  | { art: "teil"; teilId: string; label: string }
  | { art: "lager"; lagerproduktionId: string; label: string };

type Props = {
  herkunft: EtikettHerkunft;
  komponenteId: string;
  komponente: string;
  einheit: string | null;
  /** Stand der Zeile in der Checkliste: Tag des Abhakens und das daraus gerechnete Verbrauchsdatum. */
  grundlage: EtikettGrundlage;
  onClose: () => void;
  /** Nach dem Anlegen: die Seite lädt den Stand neu. */
  onErstellt: () => void;
};

type Ergebnis = { anzahl: number; produziert_am: string; verbrauchen_bis: string; seriennummern: string[]; koch: string | null };

/** Der zuletzt gewählte Koch auf diesem Gerät, damit er beim nächsten Etikett schon gewählt ist. */
const KOCH_MERKEN = "gamma.etikett.koch";
const gemerkterKoch = (): string => {
  try {
    return localStorage.getItem(KOCH_MERKEN) ?? "";
  } catch {
    return "";
  }
};
const kochMerken = (id: string) => {
  try {
    localStorage.setItem(KOCH_MERKEN, id);
  } catch {
    /* ohne Speicher: beim nächsten Mal neu wählen */
  }
};
const wert = (e: unknown) => (e as { target: HTMLInputElement }).target.value;

/**
 * Etiketten für eine abgehakte Zeile des Küchenpasses oder eine Teilmenge anlegen: Vorschlag aus der Datenbank, übersteuerbar, mit Vorschau.
 * «Anlegen» legt Charge und Beutel im Lager an und stellt die Etiketten in die Druckaufträge.
 */
export function EtikettenDialog({ herkunft, komponenteId, komponente, einheit, grundlage: zeile, onClose, onErstellt }: Props) {
  const [offen, setOffen] = useState(true);
  // undefined = lädt, null = kein Vorschlag für diese Zeile.
  const [vorschlag, setVorschlag] = useState<EtikettVorschlag | null | undefined>(undefined);
  const [f, setF] = useState<EtikettFormular>(() => etikettFormular(null, zeile, "", einheit));
  // Produktionstag aus der Datenbank: Nachproduktion = heute, sonst der Tag der Zeile. Das Verbrauchsdatum gilt für tag.tag.
  const [tag, setTag] = useState<EtikettTag | null>(null);
  const heute = heuteSchweiz();
  const grundlage: EtikettGrundlage = tag ? { produziert_am: tag.tag, haltbar_bis: tag.verbrauchen_bis, haltbarkeit_tage: zeile.haltbarkeit_tage } : zeile;
  const [fehler, setFehler] = useState<string | null>(null);
  const [speichert, setSpeichert] = useState(false);
  const [ergebnis, setErgebnis] = useState<Ergebnis | null>(null);
  const [koeche, setKoeche] = useState<Koch[]>([]);
  const [haltbarkeit, setHaltbarkeit] = useState<EtikettHaltbarkeit | null>(null);
  // Kontrolle vor dem Druck: Datum, Lagerung, Stückzahl nochmals zeigen und bei Auffälligem warnen (sperrt nichts).
  const [kontrolle, setKontrolle] = useState(false);

  useEffect(() => {
    let gilt = true;
    const abfrage =
      herkunft.art === "welle"
        ? supabase.from("etikett_vorschlag").select("*").eq("saison_id", herkunft.saisonId).eq("komponente_id", komponenteId).eq("welle_nr", herkunft.welle)
        : herkunft.art === "anlass"
          ? supabase.from("etikett_vorschlag_anlass").select("*").eq("anlass_id", herkunft.anlassId).eq("komponente_id", komponenteId)
          : herkunft.art === "lager"
            ? supabase.from("etikett_vorschlag_lager").select("*").eq("lagerproduktion_id", herkunft.lagerproduktionId)
            : supabase.from("etikett_vorschlag_teil").select("*").eq("teilproduktion_id", herkunft.teilId);
    const halt = supabase.from("etikett_haltbarkeit").select("quelle, standard_kurz, herleitung, haltbarkeit_tage").eq("komponente_id", komponenteId).maybeSingle();
    Promise.all([abfrage, tagAbfragen(), supabase.from("koch").select("id, name").eq("aktiv", true).order("name"), halt]).then(
      ([r, t, k, h]: [
        { data: EtikettVorschlag[] | null; error: { message: string } | null },
        { data: EtikettTag[] | null; error: { message: string } | null },
        { data: Koch[] | null; error: { message: string } | null },
        { data: EtikettHaltbarkeit | null; error: { message: string } | null },
      ]) => {
        if (!gilt) return;
        // Ohne Herkunft der Haltbarkeit bleibt nur die Warnung weg; anlegen geht trotzdem.
        setHaltbarkeit(h.error ? null : h.data);
        const liste = k.data ?? [];
        setKoeche(liste);
        const gemerkt = gemerkterKoch();
        const koch = liste.some((x) => x.id === gemerkt) ? gemerkt : "";
        if (r.error || t.error || k.error) {
          setF((alt) => ({ ...alt, koch_id: koch }));
          setVorschlag(null);
          return setFehler(fehlerText((r.error ?? t.error ?? k.error)!));
        }
        // Eine Komponente kann in zwei Einheiten im Bedarf stehen: die Zeile der Einheit dieser Pass-Zeile.
        const v = (r.data ?? []).find((x) => x.einheit === einheit) ?? r.data?.[0] ?? null;
        setVorschlag(v);
        const neu = t.data?.[0] ?? null;
        setTag(neu);
        setF(etikettFormular(v, neu ? { ...zeile, produziert_am: neu.tag_vorschlag } : zeile, koch, einheit));
      },
    );
    return () => {
      gilt = false;
    };
    // Der Dialog wird pro Zeile neu aufgebaut (key), die Angaben ändern sich während er offen ist nicht.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Vorschlag für den Produktionstag, oder mit Datum: das Verbrauchsdatum für diesen Tag. */
  function tagAbfragen(datum?: string) {
    const h =
      herkunft.art === "welle"
        ? { p_saison: herkunft.saisonId, p_welle: herkunft.welle }
        : herkunft.art === "anlass"
          ? { p_anlass: herkunft.anlassId }
          : herkunft.art === "lager"
            ? { p_lagerproduktion: herkunft.lagerproduktionId }
            : { p_teil: herkunft.teilId };
    return supabase.rpc("etikett_produktionstag", { p_komponente: komponenteId, ...h, ...(datum ? { p_tag: datum } : {}) });
  }

  // Anderer Produktionstag gewählt: das Verbrauchsdatum dafür rechnet die Datenbank.
  const gewaehlt = f.produziert_am;
  useEffect(() => {
    if (!tag || gewaehlt === tag.tag || !/^2\d{3}-\d{2}-\d{2}$/.test(gewaehlt)) return;
    let gilt = true;
    tagAbfragen(gewaehlt).then((r: { data: EtikettTag[] | null }) => {
      if (gilt && r.data?.[0]) setTag(r.data[0]);
    });
    return () => {
      gilt = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gewaehlt, tag]);

  const set = (teil: Partial<EtikettFormular>) => setF((alt) => ({ ...alt, ...teil }));
  // Einheit, in der das Produkt im Bedarf steht; gedruckt wird die im Formular gewählte.
  const planEinheit = vorschlag?.einheit ?? einheit;

  /** Erst prüfen, dann die Kontrolle zeigen; gedruckt wird erst mit «Drucken» in der Kontrolle. */
  function pruefen() {
    const a = etikettEingabe(f, grundlage, heute, koeche);
    if ("fehler" in a) return setFehler(a.fehler);
    setFehler(null);
    setKontrolle(true);
  }

  const hinweise = kontrollHinweise(f, vorschlag ?? null, haltbarkeit, tag, planEinheit);

  async function anlegen() {
    const a = etikettEingabe(f, grundlage, heute, koeche);
    if ("fehler" in a) {
      setKontrolle(false);
      return setFehler(a.fehler);
    }
    setSpeichert(true);
    setFehler(null);
    const r =
      herkunft.art === "welle"
        ? await supabase.rpc("etiketten_erstellen_koch", { p_saison: herkunft.saisonId, p_komponente: komponenteId, p_welle: herkunft.welle, ...a })
        : herkunft.art === "anlass"
          ? await supabase.rpc("etiketten_erstellen_anlass_koch", { p_anlass: herkunft.anlassId, p_komponente: komponenteId, ...a })
          : herkunft.art === "lager"
            ? await supabase.rpc("etiketten_erstellen_lager", { p_lagerproduktion: herkunft.lagerproduktionId, ...a })
            : await supabase.rpc("etiketten_erstellen_teil", { p_teil: herkunft.teilId, ...a });
    setSpeichert(false);
    if (r.error) return setFehler(fehlerText(r.error));
    if (a.p_koch) kochMerken(a.p_koch);
    setErgebnis(r.data as unknown as Ergebnis);
    onErstellt();
  }

  return (
    <Dialog
      open={offen}
      id="etiketten"
      title={`Etiketten: ${komponente}`}
      meta={
        herkunft.art === "teil" || herkunft.art === "lager"
          ? herkunft.label
          : `${herkunft.art === "welle" ? `Welle ${herkunft.welle}` : herkunft.anlass} · abgehakt am ${zeile.produziert_am ? formatDatum(zeile.produziert_am) : "[Datum]"}`
      }
      onClose={onClose}
      onCancel={(e) => speichert && e.preventDefault()}
      actions={
        ergebnis ? (
          <Button variant="primary" onClick={() => setOffen(false)}>Schliessen</Button>
        ) : (
          kontrolle ? (
            <>
              <Button onClick={() => setKontrolle(false)} disabled={speichert}>Zurück und ändern</Button>
              <Button variant="primary" icon="print" onClick={anlegen} disabled={speichert}>
                {speichert ? "Wird angelegt …" : hinweise.length ? "Trotzdem drucken" : "Drucken"}
              </Button>
            </>
          ) : (
            <>
              <Button onClick={() => setOffen(false)} disabled={speichert}>Abbrechen</Button>
              <Button variant="primary" onClick={pruefen} disabled={speichert || vorschlag === undefined}>
                Weiter zur Kontrolle
              </Button>
            </>
          )
        )
      }
    >
      <DruckZustand />
      {fehler ? <Notice role="alert" title="Nicht angelegt">{fehler}</Notice> : null}

      {ergebnis ? (
        <>
          <Notice role="status" tone="ok" title={`${formatZahl(ergebnis.anzahl)} Beutel im Lager angelegt`}>
            {ergebnis.koch ? `Koch ${ergebnis.koch}. ` : ""}Produziert am {formatDatum(ergebnis.produziert_am)}, verbrauchen bis {formatDatum(ergebnis.verbrauchen_bis)}. Die Etiketten stehen in den
            Druckaufträgen; gedruckt wird, sobald der Drucker angeschlossen ist.
          </Notice>
          <div>
            <div className="pl-label">Seriennummern</div>
            <p className="pl-mono pl-small">{ergebnis.seriennummern.join(" · ")}</p>
          </div>
        </>
      ) : vorschlag === undefined ? (
        <Skeleton variant="zeile" label="Vorschlag wird geladen" />
      ) : kontrolle ? (
        <>
          <p className="pl-small">Bitte vor dem Druck kurz prüfen. Was hier nicht stimmt, lieber jetzt ändern als nachdrucken.</p>
          {hinweise.length ? <Notice role="status" title="Bitte prüfen" items={hinweise} /> : null}
          <div className="pl-grid-2">
            {[
              ["Anzahl Beutel", `${f.anzahl.trim()} Beutel à ${vorschauFelder(vorschlag, f, koeche)[0].wert}`],
              ["Verbrauchen bis", `${vorschauDatum(f, grundlage)} (${verbrauchenHerleitung(f, haltbarkeit)})`],
              ["Lagerung", vorschlag?.lagerung ?? "[Lagerung]"],
              ["Produziert am", f.produziert_am ? `${formatDatum(f.produziert_am)}${f.produziert_am === heute ? " (heute)" : ""}` : "[Datum]"],
            ].map(([label, text]) => (
              <div key={label}>
                <div className="pl-label">{label}</div>
                <p>{text}</p>
              </div>
            ))}
          </div>
          <Etikett
            kopf={vorschlag?.kategorie ?? "[Kategorie]"}
            zaehler={vorschauZaehler(f)}
            titel={vorschlag?.produkt ?? komponente}
            marke={vorschlag?.tk ? "TK" : undefined}
            felder={vorschauFelder(vorschlag, f, koeche)}
            datumLabel="Verbrauchen bis"
            datum={vorschauDatum(f, grundlage)}
            code={`${vorschlag?.produkt_code ?? "[Produkt]"} · Seriennummer`}
          />
        </>
      ) : (
        <>
          <p className="pl-small">
            {vorschlagHinweis(vorschlag)} {vorschlag?.herleitung ?? ""}
          </p>
          <Select
            id="etikett-koch"
            label="Koch"
            value={f.koch_id}
            onChange={(id: string) => set({ koch_id: id })}
            options={[{ value: "", label: koeche.length ? "[Koch wählen]" : "Noch keine Köche erfasst" }, ...koeche.map((k) => ({ value: k.id, label: k.name }))]}
            hint={koeche.length ? "steht auf jedem Etikett" : "Köche erfassen unter Verwaltung › Stammdaten › Köche"}
          />
          {tag && tag.tag_zeile < heute ? (
            <div>
              <div className="pl-label">Wann produziert?</div>
              <SegmentedControl
                label="Wann produziert?"
                value={f.produziert_am}
                onChange={(d: string) => set({ produziert_am: d })}
                options={[{ value: heute, label: `Heute, ${formatDatum(heute)}` }, { value: tag.tag_zeile, label: `Am ${formatDatum(tag.tag_zeile)}` }]}
              />
              <p className="pl-small">
                {tag.nachproduktion
                  ? "Zu dieser Zeile gibt es schon Beutel von einem früheren Tag. Nachproduziertes bekommt das heutige Datum; das frühere nur wählen, wenn die Ware damals produziert wurde (z. B. Ersatz für ein beschädigtes Etikett)."
                  : "Ware von heute bekommt das heutige Datum, auch wenn die Zeile früher abgehakt wurde."}
              </p>
            </div>
          ) : null}
          <div>
            <div className="pl-label">Einheit</div>
            <SegmentedControl label="Einheit der Menge pro Beutel" value={f.einheit} onChange={(e: string) => set(einheitWechsel(f, e, vorschlag))} options={ETIKETT_EINHEITEN} />
            {einheitHinweis(f.einheit, planEinheit) ? <p className="pl-small">{einheitHinweis(f.einheit, planEinheit)}</p> : null}
          </div>
          <div className="pl-grid-2">
            <TextField id="etikett-anzahl" label="Anzahl Beutel" numeric value={f.anzahl} onChange={(e) => set({ anzahl: wert(e) })} required />
            <TextField
              id="etikett-menge"
              label={`Menge pro Beutel in ${ETIKETT_EINHEITEN.find((e) => e.value === f.einheit)?.label ?? f.einheit}`}
              numeric
              value={f.menge}
              onChange={(e) => set({ menge: wert(e) })}
              hint={vorschlag?.liter_annahme && f.einheit === "l" ? "Annahme: 1 l = 1 kg" : undefined}
              required
            />
            <TextField
              id="etikett-produziert"
              type="date"
              label="Produziert am"
              value={f.produziert_am}
              onChange={(e) => set({ produziert_am: wert(e) })}
              hint="Tag, an dem diese Ware produziert wurde; heute oder früher"
            />
            <TextField
              id="etikett-bis"
              type="date"
              label="Verbrauchen bis"
              value={f.verbrauchen_bis}
              onChange={(e) => set({ verbrauchen_bis: wert(e) })}
              hint={grundlage.haltbarkeit_tage === null ? "Haltbarkeit fehlt: von Hand setzen" : `leer = Produktionsdatum + ${grundlage.haltbarkeit_tage} Tage; nur kürzen möglich`}
              required={grundlage.haltbarkeit_tage === null}
            />
          </div>
          <div>
            <div className="pl-label">Vorschau (100 × 50 mm)</div>
            <Etikett
              kopf={vorschlag?.kategorie ?? "[Kategorie]"}
              zaehler={vorschauZaehler(f)}
              titel={vorschlag?.produkt ?? komponente}
              marke={vorschlag?.tk ? "TK" : undefined}
              felder={vorschauFelder(vorschlag, f, koeche)}
              datumLabel="Verbrauchen bis"
              datum={vorschauDatum(f, grundlage)}
              code={`${vorschlag?.produkt_code ?? "[Produkt]"} · Seriennummer`}
            />
            <p className="pl-small">Den QR-Code und die Seriennummer setzt die Datenbank beim Anlegen. Kein Anlass und keine Menülinie: diese stehen nur auf dem Kisten-Etikett.</p>
          </div>
        </>
      )}
    </Dialog>
  );
}
