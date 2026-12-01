// Transporttemperatur (01.12.2026): Formular F 5.4 «Warenannahme und Transporttemperaturen», gemessen beim Verladen und
// bei der Ankunft als Stichprobe pro Kiste. Abweichung, Grenze und Stand rechnet die Datenbank
// (transporttemperatur_erfassen, Views transport_kontrolle und transport_stichprobe); hier werden Texte gebildet und
// Eingaben geprüft. Die Datenbank prüft dieselben Regeln nochmals.
import type { Database } from "./database.types";
import { gradText, istAbweichung, temperaturAus } from "./temperatur";

type T = Database["public"]["Tables"];
type V = Database["public"]["Views"];
export type TransportGrenze = T["transport_grenze"]["Row"];
export type Kontrolle = V["transport_kontrolle"]["Row"];
export type Stichprobe = V["transport_stichprobe"]["Row"];
export type TransportStufe = "verladen" | "angekommen";

export const TRANSPORTARTEN = [
  { art: "gekühlt", label: "Gekühlt" },
  { art: "tiefgekühlt", label: "Tiefgekühlt" },
  { art: "ungekühlt", label: "Ungekühlt (Economat)" },
] as const;
export const transportartLabel = (art: string | null): string => TRANSPORTARTEN.find((a) => a.art === art)?.label ?? "[Transportart]";

export type TransportFormular = { temperatur: string; visum: string; fahrzeug: string; ort: string; massnahme: string; bemerkung: string };
export type TransportArgumente = {
  p_kiste: string; p_stufe: TransportStufe; p_temperatur: number; p_visum: string;
  p_fahrzeug?: string; p_ort?: string; p_massnahme?: string; p_bemerkung?: string;
};

/** Prüft die Eingabe wie transporttemperatur_erfassen. Grenze leer: Transportart der Kiste unbekannt, ohne Prüfung. */
export function transportEingabe(
  kiste: string, stufe: TransportStufe, grenze: Pick<TransportGrenze, "grenze_min" | "grenze_max"> | null, f: TransportFormular,
): TransportArgumente | { fehler: string } {
  const t = temperaturAus(f.temperatur);
  if (t === null || t < -40 || t > 40) return { fehler: "Temperatur im Produkt: eine Zahl von −40 bis +40 mit höchstens einer Stelle, z.B. 3.5 oder −19." };
  const visum = f.visum.trim();
  if (visum.length < 1 || visum.length > 10) return { fehler: "Visum: 1 bis 10 Zeichen, z.B. dein Kürzel." };
  const fahrzeug = f.fahrzeug.trim();
  if (fahrzeug.length > 60) return { fehler: "Fahrzeug: höchstens 60 Zeichen." };
  const ort = f.ort.trim();
  if (ort.length > 120) return { fehler: "Ort: höchstens 120 Zeichen." };
  const massnahme = f.massnahme.trim();
  if (grenze && transportAbweichung(t, grenze) && !massnahme) {
    return { fehler: `${gradText(t)} liegt ausserhalb der Grenze (${grenzeKurz(grenze)}). Bitte die Massnahme eintragen.` };
  }
  const bemerkung = f.bemerkung.trim();
  return {
    p_kiste: kiste, p_stufe: stufe, p_temperatur: t, p_visum: visum,
    ...(stufe === "verladen" && fahrzeug ? { p_fahrzeug: fahrzeug } : {}),
    ...(stufe === "angekommen" && ort ? { p_ort: ort } : {}),
    ...(massnahme ? { p_massnahme: massnahme } : {}),
    ...(bemerkung ? { p_bemerkung: bemerkung } : {}),
  };
}

export const transportAbweichung = (t: number, g: Pick<TransportGrenze, "grenze_min" | "grenze_max">) => istAbweichung(t, g.grenze_min, g.grenze_max);

/** «höchstens +5.0 °C» oder «0.0 bis +5.0 °C». */
export function grenzeKurz(g: Pick<TransportGrenze, "grenze_min" | "grenze_max"> | null): string {
  if (!g || g.grenze_max === null || g.grenze_max === undefined) return "ohne Grenze";
  if (g.grenze_min === null || g.grenze_min === undefined) return `höchstens ${gradText(g.grenze_max)}`;
  return `${gradText(g.grenze_min).replace(" °C", "")} bis ${gradText(g.grenze_max)}`;
}

/**
 * Stand der Stichproben einer Stufe im Spiel für den Kopf der Scan-Fläche: «Temperatur gekühlt offen».
 * Leer, wenn nichts offen ist. Soll: eine Messung pro Spiel, Stufe und Transportart (Entscheid Dominik 01.12.2026).
 */
export function stichprobeOffen(zeilen: Stichprobe[], stufe: TransportStufe): string {
  const offen = zeilen.filter((z) => z.stufe === stufe && z.status === "offen").map((z) => transportartLabel(z.transportart).replace(" (Economat)", "").toLowerCase());
  return offen.length ? `Temperatur ${offen.join(", ")} offen` : "";
}

export type ZeilenStatus = "ok" | "warn" | "critical" | "neutral";
/** Pill für eine Zeile der Liste F 5.4. */
export function kontrollePill(k: Pick<Kontrolle, "status" | "abfahrt_id" | "ankunft_id" | "grenze_max">): { status: ZeilenStatus; text: string } {
  if (k.status === "abweichung") return { status: "critical", text: "Abweichung" };
  if (!k.abfahrt_id) return { status: "warn", text: "Abfahrt fehlt" };
  if (!k.ankunft_id) return { status: "neutral", text: "Ankunft offen" };
  if (k.grenze_max === null) return { status: "warn", text: "ohne Grenze" };
  return { status: "ok", text: "ok" };
}

/** Fahrzeug pro Spiel auf diesem Gerät merken: beim Verladen misst man meist mehrere Kisten aus demselben Auto. */
export const fahrzeugSchluessel = (service: string) => `gamma.transport.fahrzeug.${service}`;
