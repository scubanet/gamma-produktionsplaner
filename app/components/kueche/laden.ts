// Laden des Küchenpasses «Saison» und der Stammdaten (Konservierung, Rezept); auch vom Pass «Alle» genutzt.
import { supabase } from "@/lib/supabase";
import { saisonAktuell } from "@/lib/saison";
import { alleSeiten } from "@/lib/seiten";
import type { ChecklisteZeile } from "@/lib/checkliste";
import type { OhneWelle } from "@/lib/kueche";
import type { Vorschlag } from "@/lib/wellen";
import type { ZuteilungKurz } from "@/lib/produktionsliste";
import type { TeilStand } from "@/lib/teilproduktion";

export type Daten = { saisonId: string; saison: string; vorschlag: Vorschlag[]; checkliste: ChecklisteZeile[]; teile: TeilStand[]; ohneWelle: OhneWelle[] };

export async function laden(): Promise<Daten | null> {
  // Aktuelle Saison nach der Regel der Datenbank (saison_aktuell): die des nächsten Anlasses.
  const id = await saisonAktuell();
  if (!id) return null;
  const u = await supabase.from("wellen_uebersicht").select("saison_id, saison").eq("saison_id", id).maybeSingle();
  if (u.error) throw u.error;
  if (!u.data?.saison_id) return null;
  const s = u.data.saison_id;
  const [vorschlag, checkliste, teile, ohneWelle] = await Promise.all([
    alleSeiten<Vorschlag>((von, bis) => supabase.from("wellen_vorschlag").select("*").eq("saison_id", s).order("produktion_am").order("komponente_id").range(von, bis)),
    alleSeiten<ChecklisteZeile>((von, bis) => supabase.from("produktion_checkliste").select("*").eq("saison_id", s).gte("welle_nr", 0).order("komponente_id").order("welle_nr").range(von, bis)),
    // Teilmengen (Migration 20261201170000). Fehlt die View noch, läuft der Pass ohne Teilmengen.
    supabase.from("teilproduktion_stand").select("*").eq("saison_id", s).then((r) => (r.error ? [] : (r.data ?? []))),
    // Name, Kategorie und Menge der Komponenten ohne Welle (Checkliste welle_nr 0) stehen nicht im Wellen-Vorschlag.
    alleSeiten<OhneWelle>((von, bis) => supabase.from("produktionsliste").select("komponente_id, komponente, kategorie, status, menge_total, einheit_total").eq("saison_id", s).order("komponente_id").order("einheit_total").range(von, bis)),
  ]);
  return { saisonId: s, saison: u.data.saison ?? "[Saison]", vorschlag, checkliste, teile, ohneWelle };
}

export type Stamm = { zuteilung: Map<string, ZuteilungKurz>; slug: Map<string, string> };

/** Konservierung, Lagerart und Rezept je Komponente: ändert sich selten, darum nur einmal geladen (nicht jede Minute). */
export async function stammLaden(): Promise<Stamm> {
  const [zuteilung, rezepte] = await Promise.all([
    alleSeiten<ZuteilungKurz>((von, bis) => supabase.from("komponente_zuteilung").select("id, produktion, lager_0_2, lager_tk, lager_trocken, rezept_id").order("id").range(von, bis)),
    alleSeiten<{ id: string; slug: string }>((von, bis) => supabase.from("rezept").select("id, slug").order("id").range(von, bis)),
  ]);
  return { zuteilung: new Map(zuteilung.flatMap((z) => (z.id ? [[z.id, z] as const] : []))), slug: new Map(rezepte.map((r) => [r.id, r.slug])) };
}

