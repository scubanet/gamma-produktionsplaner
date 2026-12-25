// Ähnlichkeit von Namen: für Katalog-Gerichte und Komponenten beim Import und beim Suchen.

const norm = (s: string) =>
  s.toLocaleLowerCase("de-CH").replace(/^(gw|sc)\d+\s+/, "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
/** Gemerkte Dreiergruppen: beim Import wird jeder Bestandteil mit allen Komponenten verglichen. */
const gemerkt = new Map<string, Set<string>>();
const trigramme = (s: string) => {
  const da = gemerkt.get(s);
  if (da) return da;
  const t = `  ${norm(s)} `;
  const out = new Set<string>();
  for (let i = 0; i < t.length - 2; i++) out.add(t.slice(i, i + 3));
  if (gemerkt.size > 20000) gemerkt.clear();
  gemerkt.set(s, out);
  return out;
};

/** Ähnlichkeit zweier Namen (Dice über Buchstaben-Dreiergruppen), 0 bis 1. */
export function aehnlichkeit(a: string, b: string): number {
  const x = trigramme(a);
  const y = trigramme(b);
  if (!x.size || !y.size) return 0;
  let gemeinsam = 0;
  for (const t of x) if (y.has(t)) gemeinsam++;
  return (2 * gemeinsam) / (x.size + y.size);
}
