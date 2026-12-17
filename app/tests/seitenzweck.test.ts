import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GRUPPEN } from "../lib/navigation";
import { MIT_EIGENEM_SATZ, ZWECK } from "../lib/seitenzweck";

const seiteDatei = (href: string) => join(__dirname, "..", "app", "(geschuetzt)", href === "/" ? "" : href, "page.tsx");

describe("Seitenzweck", () => {
  const menue = GRUPPEN.flatMap((g) => g.bereiche.map((b) => b.href));

  it("jede Seite im Menü erklärt in einem Satz, wofür sie da ist", () => {
    for (const href of menue) expect(ZWECK[href] || MIT_EIGENEM_SATZ.includes(href), href).toBeTruthy();
  });

  it("jede Seite mit Eintrag zeigt den Satz unter dem Titel", () => {
    for (const href of Object.keys(ZWECK)) expect(readFileSync(seiteDatei(href), "utf8"), href).toContain(`<Seitenzweck seite="${href}"`);
  });

  it("Sätze sind kurz, ohne ß und ohne Excel-Herkunft", () => {
    for (const [href, text] of Object.entries(ZWECK)) {
      expect(text.length, href).toBeLessThanOrEqual(170);
      expect(text, href).not.toMatch(/ß|Excel/);
    }
  });
});
