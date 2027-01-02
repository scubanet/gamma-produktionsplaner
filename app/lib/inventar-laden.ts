// Inventarliste mit Warenwert. Menge, Preis und Wert kommen aus der Datenbank: offen aus inventur_liste,
// gebucht festgehalten in inventur_position.
import { ohneLeere } from "./inventar";
import type { Inventur, Listenzeile } from "./inventur";
import type { ExcelSumme, ExcelZeile } from "./inventur-excel";
import { alleSeiten } from "./seiten";
import { supabase } from "./supabase";

export type Inventar = { zeilen: ExcelZeile[]; summen: ExcelSumme[] };

export async function inventarLaden(i: Pick<Inventur, "id" | "gebucht_am">): Promise<Inventar> {
  const [zeilen, summen] = await Promise.all([
    i.gebucht_am
      ? alleSeiten<ExcelZeile>((von, bis) => supabase.from("inventur_position").select("*").eq("inventur_id", i.id).order("id").range(von, bis))
      : alleSeiten<Listenzeile>((von, bis) => supabase.from("inventur_liste").select("*").eq("inventur_id", i.id).order("art").order("bezeichnung").order("produkt_id").order("artikel_id").order("einheit").order("inhalt").range(von, bis)),
    supabase.from("inventur_summe").select("*").eq("inventur_id", i.id),
  ]);
  if (summen.error) throw summen.error;
  return ohneLeere({ zeilen, summen: summen.data });
}
