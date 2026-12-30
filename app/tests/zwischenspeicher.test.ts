import { describe, expect, it } from "vitest";
import { HOECHSTENS, zwischenspeicher, type Ablage, type Eintrag } from "../lib/zwischenspeicher";

function ablage() {
  const m = new Map<string, Eintrag>();
  const a: Ablage = {
    lesen: async (s) => m.get(s),
    schreiben: async (s, e) => void m.set(s, structuredClone(e)),
    raeumen: async (behalten) => {
      for (const [s, e] of [...m]) if (!behalten(s, e)) m.delete(s);
    },
  };
  return { m, a };
}

describe("Zwischenspeicher", () => {
  it("zeigt nach dem Neustart den letzten Stand, auch Maps", async () => {
    const { a } = ablage();
    const z1 = zwischenspeicher(a);
    z1.fuer("a");
    await z1.merken("heute", Promise.resolve(new Map([["x", 1]])));
    const z2 = zwischenspeicher(a);
    z2.fuer("a");
    expect((await z2.lesen<Map<string, number>>("heute"))?.wert.get("x")).toBe(1);
  });

  it("zeigt nie den Stand eines anderen Benutzers und löscht ihn", async () => {
    const { a, m } = ablage();
    const z = zwischenspeicher(a);
    z.fuer("a");
    await z.merken("s", Promise.resolve(1));
    z.fuer("b");
    expect(await z.lesen("s")).toBeUndefined();
    await Promise.resolve();
    expect(m.size).toBe(0);
  });

  it("merkt nichts mehr, wenn während des Abrufs abgemeldet wird", async () => {
    const { a, m } = ablage();
    const z = zwischenspeicher(a);
    z.fuer("a");
    let ok: (w: number) => void = () => undefined;
    const p = z.merken("s", new Promise<number>((r) => (ok = r)));
    z.fuer(null);
    ok(1);
    expect(await p).toBe(1);
    expect(m.size).toBe(0);
    expect(await z.lesen("s")).toBeUndefined();
  });

  it("ein früher gestarteter Abruf überschreibt den späteren nicht", async () => {
    const z = zwischenspeicher(ablage().a);
    z.fuer("a");
    let alt: (w: string) => void = () => undefined;
    const p = z.merken("s", new Promise<string>((r) => (alt = r)));
    await z.merken("s", Promise.resolve("neu"));
    alt("alt");
    await p;
    expect((await z.lesen("s"))?.wert).toBe("neu");
  });

  it("zeigt nichts, das älter als 24 Stunden ist", async () => {
    let jetzt = 0;
    const z = zwischenspeicher(ablage().a, () => jetzt);
    z.fuer("a");
    await z.merken("s", Promise.resolve(1));
    jetzt = HOECHSTENS - 1;
    expect((await z.lesen("s"))?.wert).toBe(1);
    jetzt = HOECHSTENS;
    expect(await z.lesen("s")).toBeUndefined();
  });

  it("führt Häkchen nach, auch wenn der Stand aus der Ablage kommt, und behält die Uhrzeit", async () => {
    let jetzt = 5;
    const { a } = ablage();
    const z1 = zwischenspeicher(a, () => jetzt);
    z1.fuer("a");
    await z1.merken("s", Promise.resolve({ an: false }));
    jetzt = 9;
    const z2 = zwischenspeicher(a, () => jetzt);
    z2.fuer("a");
    z2.nachfuehren<{ an: boolean }>("s", () => ({ an: true }));
    expect(await z2.lesen("s")).toMatchObject({ zeit: 5, wert: { an: false } });
    z2.nachfuehren<{ an: boolean }>("s", (g) => ({ ...g, an: true }));
    const z3 = zwischenspeicher(a, () => jetzt);
    z3.fuer("a");
    expect(await z3.lesen("s")).toMatchObject({ zeit: 5, wert: { an: true } });
  });

  it("reicht Fehler weiter und behält den alten Stand", async () => {
    const z = zwischenspeicher(ablage().a);
    z.fuer("a");
    await z.merken("s", Promise.resolve(1));
    await expect(z.merken("s", Promise.reject(new Error("Netz")))).rejects.toThrow("Netz");
    expect((await z.lesen("s"))?.wert).toBe(1);
  });

  it("läuft ohne Speicher im Browser weiter", async () => {
    const nein = async () => Promise.reject(new Error("gesperrt"));
    const z = zwischenspeicher({ lesen: nein, schreiben: nein, raeumen: nein });
    z.fuer("a");
    expect(await z.lesen("s")).toBeUndefined();
    expect(await z.merken("s", Promise.resolve(2))).toBe(2);
    expect((await z.lesen("s"))?.wert).toBe(2);
  });
});
