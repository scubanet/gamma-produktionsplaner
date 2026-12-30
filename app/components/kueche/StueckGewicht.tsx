"use client";

import { useEffect, useState } from "react";
import { Button, TextField } from "@/lib/planer";
import { useStufe } from "@/components/Anmeldung";
import { fehlerText } from "@/lib/fehler";
import { formatMengeLesbar } from "@/lib/format";
import { darf } from "@/lib/stufe";
import { grammProStueck } from "@/lib/stueck";
import { supabase } from "@/lib/supabase";

/** Menge in einer anderen Einheit; null, wenn sie sich nicht umrechnen lässt. Dieselbe Einheit braucht keine Abfrage. */
export async function umrechnen(menge: number, von: string, nach: string, stueckG: number | null): Promise<number | null> {
  if (von === nach) return menge;
  const { data } = await supabase.rpc("menge_umrechnen", { p_menge: menge, p_von: von, p_nach: nach, p_stueck_g: stueckG ?? undefined });
  return data ?? null;
}

type Geladen = { komponente: string; gespeichert: number | null; portion: number | null; annahme: boolean };

/** Gewicht pro Stück eines Produkts: laden, ändern und mit dem Einplanen speichern. Ohne Komponente wird nichts geladen. */
export function useStueckGewicht(komponenteId: string) {
  const planen = darf(useStufe(), "planen");
  const [geladen, setGeladen] = useState<Geladen | null>(null);
  const [eingabe, setEingabe] = useState<{ komponente: string; text: string } | null>(null);

  useEffect(() => {
    if (!komponenteId) return;
    let gilt = true;
    supabase
      .from("komponente")
      .select("stueck_g, rezept:rezept!komponente_rezept_id_fkey(portion_g, portionen_annahme, ergibt_annahme)")
      .eq("id", komponenteId)
      .maybeSingle()
      .then(({ data }) => {
        if (!gilt || !data) return;
        const r = data.rezept;
        setGeladen({ komponente: komponenteId, gespeichert: data.stueck_g, portion: r?.portion_g ?? null, annahme: !!(r?.portionen_annahme || r?.ergibt_annahme) });
      });
    return () => {
      gilt = false;
    };
  }, [komponenteId]);

  const stand = geladen?.komponente === komponenteId ? geladen : null;
  const text = eingabe?.komponente === komponenteId ? eingabe.text : stand?.gespeichert != null ? String(stand.gespeichert) : "";
  const gramm = grammProStueck(text);

  /** Speichert eine geänderte Eingabe; Fehlertext oder null. Ein leeres Feld löscht nichts. */
  async function speichern(): Promise<string | null> {
    if (gramm === undefined) return "Gewicht pro Stück: eine Zahl über 0 in Gramm, oder leer.";
    if (!planen || !stand || gramm === null || gramm === stand.gespeichert) return null;
    const r = await supabase.from("komponente").update({ stueck_g: gramm }).eq("id", komponenteId).select("id");
    if (r.error) return fehlerText(r.error);
    if (!r.data?.length) return "Gewicht pro Stück nicht gespeichert: keine Berechtigung.";
    setGeladen({ ...stand, gespeichert: gramm });
    return null;
  }

  return { planen, stand, text, gramm: gramm ?? null, setText: (t: string) => setEingabe({ komponente: komponenteId, text: t }), speichern };
}

/** Feld «Gewicht pro Stück» mit der Menge in kg. Steht im Rezept ein Portionsgewicht, lässt es sich übernehmen. */
export function StueckGewicht({ stand: s, menge, bedarfInKg = false }: { stand: ReturnType<typeof useStueckGewicht>; menge: string; bedarfInKg?: boolean }) {
  const anzahl = Number(menge.trim().replace(",", "."));
  const schluessel = `${anzahl}|${s.gramm}`;
  const [kg, setKg] = useState<{ schluessel: string; wert: number | null } | null>(null);

  useEffect(() => {
    if (!s.gramm || !(anzahl > 0)) return;
    let gilt = true;
    umrechnen(anzahl, "Stk", "kg", s.gramm).then((wert) => gilt && setKg({ schluessel, wert }));
    return () => {
      gilt = false;
    };
  }, [anzahl, s.gramm, schluessel]);

  if (!s.stand) return null;
  const { portion, annahme } = s.stand;
  const rezept = portion ? `Im Rezept: ${portion} g pro Portion${annahme ? " (Annahme)" : ""}` : null;
  return (
    <div>
      {s.planen ? (
        <TextField
          id="stueck-gewicht"
          label="Gewicht pro Stück in g"
          numeric
          value={s.text}
          onChange={(e) => s.setText((e as unknown as { target: HTMLInputElement }).target.value)}
          hint={rezept ?? "gilt für das Produkt, einmal eintragen genügt"}
        />
      ) : null}
      {s.planen && portion && !s.text ? <Button onClick={() => s.setText(String(portion))}>{`${portion} g übernehmen`}</Button> : null}
      <p className="pl-small" role="status">
        {!s.gramm
          ? `Ohne Gewicht pro Stück lässt sich die Menge nicht in kg umrechnen: Der Einkauf rechnet keine Zutaten${bedarfInKg ? ", und der Bedarf in kg gilt weiter als nicht eingeplant" : ""}.`
          : kg?.schluessel === schluessel && kg.wert !== null
            ? `${anzahl} Stück à ${s.gramm} g = ${formatMengeLesbar(kg.wert, "kg")}`
            : ""}
      </p>
    </div>
  );
}
