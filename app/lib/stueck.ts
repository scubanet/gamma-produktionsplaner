// Planen in Stück (Wunsch Dominik 30.12.2026): Einheiten und Gewicht pro Stück (komponente.stueck_g). Umgerechnet wird in
// der Datenbank (Funktion menge_umrechnen, siehe StueckGewicht.tsx), damit Dialog, Lager und Einkauf gleich rechnen.
import { ETIKETT_EINHEITEN } from "./etikett";

export const einheitLabel = (einheit: string) => ETIKETT_EINHEITEN.find((e) => e.value === einheit)?.label ?? einheit;

/** Gewicht pro Stück aus der Eingabe: Gramm, null = leer, undefined = keine gültige Zahl. */
export function grammProStueck(text: string): number | null | undefined {
  const t = text.trim().replace(",", ".");
  if (!t) return null;
  return /^\d+(\.\d{1,2})?$/.test(t) && Number(t) > 0 ? Number(t) : undefined;
}
