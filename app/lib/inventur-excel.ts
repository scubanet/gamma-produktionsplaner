// Inventarliste als Excel für die Buchhaltung. Menge, Preis und Wert kommen fertig aus der Datenbank.
export type ExcelZeile = {
  art: string | null; code: string | null; bezeichnung: string | null; gruppe: string | null; orte: string | null; einheit: string | null; inhalt: number | null;
  soll: number | null; gezaehlt: number | null; menge: number | null; preis: number | null; wert: number | null; status: string | null; herleitung: string | null;
};
export type ExcelSumme = { art: string | null; positionen: number | null; gezaehlt: number | null; ohne_preis: number | null; wert: number | null };
export type ExcelKopf = { name: string; stichtag: string; gebucht: boolean };

const STATUS: Record<string, string> = {
  nicht_gezaehlt: "nicht gezählt", unvollstaendig: "unvollständig gezählt", weniger: "weniger als im System", mehr: "mehr als im System", stimmt: "stimmt", gezaehlt: "gezählt",
};
const ART: Record<string, string> = { beutel: "Eigenproduktion", zukauf: "Zukauf und Rohware" };
type Zelle = { value: string | number | Date; format?: string; fontWeight?: "bold" };
const zahl = (n: number | null, leer = "", format = "0.00"): Zelle => (n === null ? { value: leer } : { value: n, format });

export function inventarZeilen(kopf: ExcelKopf, zeilen: ExcelZeile[], summen: ExcelSumme[]): Zelle[][] {
  const fett = (value: string): Zelle => ({ value, fontWeight: "bold" });
  const sortiert = [...zeilen].sort((a, b) => (a.art ?? "").localeCompare(b.art ?? "") || (a.gruppe ?? "").localeCompare(b.gruppe ?? "", "de-CH") || (a.bezeichnung ?? "").localeCompare(b.bezeichnung ?? "", "de-CH"));
  return [
    [fett(kopf.name)],
    [{ value: "Stichtag" }, { value: new Date(`${kopf.stichtag}T00:00:00Z`), format: "dd.mm.yyyy" }, { value: kopf.gebucht ? "gebucht" : "Entwurf, noch nicht gebucht" }],
    [],
    [fett("Warenwert"), fett("CHF"), fett("Gezählte Positionen"), fett("Davon ohne Preis"), fett("Nicht gezählt")],
    ...[...summen].sort((a, b) => (a.art ?? "").localeCompare(b.art ?? "")).map((s) => [
      { value: ART[s.art ?? ""] ?? "" }, zahl(s.wert, "[Preis]"), zahl(s.gezaehlt, "", "0"), zahl(s.ohne_preis, "", "0"),
      zahl((s.positionen ?? 0) - (s.gezaehlt ?? 0), "", "0"),
    ]),
    [],
    ["Art", "Nummer", "Bezeichnung", "Kategorie, Lieferant", "Lagerorte", "Einheit", "Inhalt pro Beutel", "Beutel im System", "Gezählt", "Menge", "Preis CHF", "Wert CHF", "Status", "Herleitung"].map(fett),
    ...sortiert.map((z) => [
      { value: ART[z.art ?? ""] ?? "" }, { value: z.code ?? "" }, { value: z.bezeichnung ?? "" }, { value: z.gruppe ?? "" }, { value: z.orte ?? "" }, { value: z.einheit ?? "" },
      zahl(z.inhalt, "", "0.###"), zahl(z.soll, "", "0"), zahl(z.gezaehlt, "", "0.##"), zahl(z.menge), zahl(z.preis, z.menge === null ? "" : "[Preis]"), zahl(z.wert, z.menge === null ? "" : "[Preis]"),
      { value: STATUS[z.status ?? ""] ?? "" }, { value: z.herleitung ?? "" },
    ]),
  ];
}

export async function inventarExcel(kopf: ExcelKopf, zeilen: ExcelZeile[], summen: ExcelSumme[]) {
  const { default: writeXlsxFile } = await import("write-excel-file/browser");
  await writeXlsxFile(inventarZeilen(kopf, zeilen, summen), {
    sheet: "Inventar",
    columns: [22, 16, 36, 24, 40, 9, 12, 12, 10, 10, 11, 12, 24, 70].map((width) => ({ width })),
  }).toFile(`inventar-${kopf.stichtag}${kopf.gebucht ? "" : "-entwurf"}.xlsx`);
}
