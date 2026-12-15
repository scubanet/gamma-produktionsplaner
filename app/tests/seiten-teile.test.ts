import { describe, expect, it } from "vitest";
import { alleSeitenInTeilen, teile } from "../lib/seiten";

describe("teile", () => {
  it("teilt eine lange Liste in Stücke", () => {
    const ids = Array.from({ length: 1207 }, (_, i) => `id${i}`);
    const t = teile(ids, 150);
    expect(t).toHaveLength(9);
    expect(t.flat()).toEqual(ids);
    expect(Math.max(...t.map((x) => x.length))).toBe(150);
  });
  it("leere Liste ergibt keine Teile", () => {
    expect(teile([], 150)).toEqual([]);
  });
});

describe("alleSeitenInTeilen", () => {
  it("fragt jeden Teil ab und lädt jede Seite", async () => {
    const ids = Array.from({ length: 400 }, (_, i) => `id${i}`);
    const aufrufe: string[][] = [];
    const r = await alleSeitenInTeilen(ids, async (teil) => {
      aufrufe.push(teil);
      return { data: teil.map((id) => ({ id })), error: null };
    });
    expect(aufrufe.map((x) => x.length)).toEqual([150, 150, 100]);
    expect(r.map((x) => x.id)).toEqual(ids);
  });
  it("ohne IDs keine Abfrage", async () => {
    let n = 0;
    const r = await alleSeitenInTeilen([], async () => {
      n++;
      return { data: [], error: null };
    });
    expect(r).toEqual([]);
    expect(n).toBe(0);
  });
});
