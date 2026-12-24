import { describe, expect, it } from "vitest";
import { formatMengeLesbar, formatWellenMenge, formatZeitraum } from "../lib/format";

// Wunsch Dominik 13.12.2026: auf «Küche heute» Mengen in Kilo und Gramm oder Liter, nie «ganze Menge».
describe("formatMengeLesbar", () => {
  it("zeigt unter 1 kg Gramm und unter 1 l Deziliter", () => {
    expect(formatMengeLesbar(0.45, "kg")).toBe("450 g");
    expect(formatMengeLesbar(0.005, "kg")).toBe("5 g");
    expect(formatMengeLesbar(0.5, "l")).toBe("5 dl");
    expect(formatMengeLesbar(0.05, "l")).toBe("0.5 dl");
  });
  it("zeigt ab 1 kg bzw. 1 l mit 2 Stellen", () => {
    expect(formatMengeLesbar(38.25, "kg")).toBe("38.25 kg");
    expect(formatMengeLesbar(3, "l")).toBe("3.00 l");
    expect(formatMengeLesbar(1200, "g")).toBe("1.20 kg");
  });
  it("lässt Stückware als Stück und fehlende Mengen als Platzhalter", () => {
    expect(formatMengeLesbar(550, "Stk")).toBe("550 Stk");
    expect(formatMengeLesbar(null, "kg")).toBe("[Menge]");
  });
});

describe("formatWellenMenge", () => {
  it("zeigt den bekannten Teil, wenn einzelne Services noch keine Menge haben", () => {
    expect(formatWellenMenge(null, 60.5, "kg")).toBe("60.50 kg + [Menge]");
    expect(formatWellenMenge(null, null, "kg")).toBe("[Menge]");
    expect(formatWellenMenge(28.6, null, "kg")).toBe("28.60 kg");
  });
});

describe("formatZeitraum", () => {
  it("wiederholt Monat und Jahr nur, wenn sie wechseln", () => {
    expect(formatZeitraum("2026-12-26", "2026-12-31")).toBe("26.–31.12.2026");
    expect(formatZeitraum("2026-11-30", "2026-12-02")).toBe("30.11.–02.12.2026");
    expect(formatZeitraum("2026-12-30", "2027-01-02")).toBe("30.12.2026–02.01.2027");
  });
  it("zeigt eintägige Anlässe als ein Datum", () => {
    expect(formatZeitraum("2027-01-03", null)).toBe("03.01.2027");
    expect(formatZeitraum("2027-01-03", "2027-01-03")).toBe("03.01.2027");
    expect(formatZeitraum(null, null)).toBe("–");
  });
});
