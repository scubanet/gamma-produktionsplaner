import { supabase } from "./supabase";

/** Saison, die Küchenpass, Wellen, Produktion, Einkauf und Systemzuteilung zeigen. Die Regel steht in der Datenbank
 *  (saison_aktuell, Migration 20261201132519): die Saison des nächsten Anlasses, der noch nicht vorbei ist; sonst die
 *  des letzten Anlasses; ohne Anlass die jüngste nach Name. null = es gibt keine Saison. */
export async function saisonAktuell(): Promise<string | null> {
  const r = await supabase.rpc("saison_aktuell");
  if (r.error) throw r.error;
  return (r.data as string | null) ?? null;
}
