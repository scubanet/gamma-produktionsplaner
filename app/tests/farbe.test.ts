import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { lagerartVon, lagerTeile, offenTon, tonVon } from "../lib/farbe";
import { bereichFarbe } from "../lib/navigation";

describe("Farben nach Bedeutung", () => {
  it("Antwort der Datenbank als Ton; Unbekanntes ist «bitte prüfen», nie grün", () => {
    expect([tonVon("gruen"), tonVon("gelb"), tonVon("rot"), tonVon(undefined)]).toEqual(["ok", "warn", "critical", "warn"]);
  });
  it("Leitstand: nichts offen grün, sonst gelb, ohne Zahl keine Farbe", () => {
    expect([offenTon(0), offenTon(3), offenTon(null), offenTon(undefined)]).toEqual(["ok", "warn", undefined, undefined]);
  });
  it("erkennt die Lagerart, Produktionssysteme und Tage bleiben Text", () => {
    expect(["TK", "TK −18 °C", "0–2 °C", "Gekühlt", "Economat"].map(lagerartVon)).toEqual(["tk", "tk", "kuehl", "kuehl", "trocken"]);
    expect(["SV", "SF", "21 Tage", "[Lagerung]", "–"].map(lagerartVon)).toEqual([null, null, null, null, null]);
  });
  it("zerlegt den Text, ohne etwas wegzulassen", () => {
    const text = "SF · SV · 0–2 °C, TK, 21 Tage";
    expect(lagerTeile(text).map((t) => t.trenner + t.text).join("")).toBe(text);
  });
  it("jede Seite trägt die Farbe ihres Bereichs", () => {
    expect(["/", "/heute/", "/rezepte/bearbeiten/", "/anlaesse/mep/", "/stammdaten/", "/e/"].map(bereichFarbe)).toEqual(["planung", "heute", "rezepte", "anlaesse", "verwaltung", "heute"]);
  });
});

describe("Kontraste der Farb-Tokens (WCAG AA, Hell und Dunkel)", () => {
  const tokens = JSON.parse(readFileSync(new URL("../../design-system/tokens.json", import.meta.url), "utf8")).color.tokens as { name: string; value: Record<string, string> }[];
  const hex = (name: string, thema: string) => tokens.find((t) => t.name === name)!.value[thema];
  const hell = (h: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const kontrast = (a: string, b: string) => {
    const [x, y] = [hell(a), hell(b)].sort((m, n) => n - m);
    return (x + 0.05) / (y + 0.05);
  };
  const status = ["ok", "info", "warn", "critical"];
  const bereiche = ["heute", "anlaesse", "planung", "rezepte", "verwaltung"];
  const text: [string, string][] = [
    ...status.map((s) => [`status-${s}-ink`, `status-${s}-bg`] as [string, string]),
    ...["tk", "kuehl", "trocken"].map((l) => [`lager-${l}-ink`, `lager-${l}-bg`] as [string, string]),
    ...bereiche.flatMap((b) => [["on-bereich", `bereich-${b}`], [`bereich-${b}`, `bereich-${b}-tint`], [`bereich-${b}`, "ground"], ["ink-secondary", `bereich-${b}-tint`]] as [string, string][]),
  ];
  const zeichen: [string, string][] = status.flatMap((s) => [[`status-${s}-mark`, `status-${s}-bg`], [`status-${s}-mark`, "ground"]] as [string, string][]);
  it.each(["light", "dark"])("%s", (thema) => {
    expect(text.filter(([a, b]) => kontrast(hex(a, thema), hex(b, thema)) < 4.5)).toEqual([]);
    expect(zeichen.filter(([a, b]) => kontrast(hex(a, thema), hex(b, thema)) < 3)).toEqual([]);
  });
});
