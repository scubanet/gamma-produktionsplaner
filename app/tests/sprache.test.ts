import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { spracheVerfuegbar, zuhoeren } from "../lib/sprache";

class Attrappe {
  static alle: Attrappe[] = [];
  lang = "";
  continuous = true;
  interimResults = false;
  onresult: ((e: unknown) => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  start = vi.fn();
  stop = vi.fn();
  abort = vi.fn();
  constructor() {
    Attrappe.alle.push(this);
  }
  sagt(...teile: string[]) {
    this.onresult?.({ results: teile.map((transcript) => [{ transcript }]) });
  }
}

const an = () => ({ text: vi.fn(), ende: vi.fn() });

describe("Spracheingabe", () => {
  beforeEach(() => {
    Attrappe.alle = [];
    vi.stubGlobal("window", { webkitSpeechRecognition: Attrappe });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("nur verfügbar, wenn der Browser es kann", () => {
    expect(spracheVerfuegbar()).toBe(true);
    vi.stubGlobal("window", {});
    expect(spracheVerfuegbar()).toBe(false);
  });

  it("meldet laufend den ganzen Text und am Schluss einmal das Ende", () => {
    const a = an();
    zuhoeren(a);
    const e = Attrappe.alle[0];
    expect([e.lang, e.continuous, e.interimResults]).toEqual(["de-CH", false, true]);
    e.sagt("Rezept");
    e.sagt("Rezept ", " Gulaschsuppe");
    e.onend?.();
    e.onend?.();
    expect(a.text.mock.calls).toEqual([["Rezept"], ["Rezept Gulaschsuppe"]]);
    expect(a.ende.mock.calls).toEqual([[null]]);
  });

  it("Fehler und das folgende Ende geben eine einzige Meldung", () => {
    const a = an();
    zuhoeren(a);
    Attrappe.alle[0].onerror?.({ error: "service-not-allowed" });
    Attrappe.alle[0].onend?.();
    expect(a.ende).toHaveBeenCalledTimes(1);
    expect(a.ende.mock.calls[0][0]).toContain("Diktierfunktion");
  });

  it("nichts gesagt: Hinweis statt Stille", () => {
    const a = an();
    zuhoeren(a);
    Attrappe.alle[0].onend?.();
    expect(a.ende.mock.calls[0][0]).toContain("Nichts gehört");
  });

  it("nach dem Abbrechen kommt nichts mehr, nach «fertig» schon", () => {
    const a = an();
    zuhoeren(a).abbrechen();
    Attrappe.alle[0].sagt("zu spät");
    Attrappe.alle[0].onend?.();
    expect(a.text).not.toHaveBeenCalled();
    expect(a.ende).not.toHaveBeenCalled();
    zuhoeren(a).fertig();
    Attrappe.alle[1].sagt("Heute");
    expect(a.text).toHaveBeenCalledWith("Heute");
  });

  it("ohne de-CH weiter mit de-DE", () => {
    const a = an();
    zuhoeren(a);
    Attrappe.alle[0].onerror?.({ error: "language-not-supported" });
    Attrappe.alle[0].onend?.();
    expect(Attrappe.alle[1].lang).toBe("de-DE");
    expect(a.ende).not.toHaveBeenCalled();
  });

  it("der Webserver gibt das Mikrofon für die eigene Seite frei", () => {
    expect(readFileSync(new URL("../public/.htaccess", import.meta.url), "utf8")).toContain("microphone=(self)");
  });
});
