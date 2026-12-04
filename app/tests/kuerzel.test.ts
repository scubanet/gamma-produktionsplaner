import { describe, expect, it } from "vitest";
import { kuerzelBereinigen } from "../lib/kuerzel";

describe("Kürzel", () => {
  it("gross, ohne Leerzeichen, höchstens 6 Zeichen", () => {
    expect(kuerzelBereinigen(" dw ")).toBe("DW");
    expect(kuerzelBereinigen("a b c")).toBe("ABC");
    expect(kuerzelBereinigen("abcdefgh")).toBe("ABCDEF");
    expect(kuerzelBereinigen("")).toBe("");
  });
});
