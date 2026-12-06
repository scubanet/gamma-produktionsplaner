// PDF im Browser lesen (pdf.js): nur die Textebene, nichts verlässt den Rechner.
// Der Worker läuft im selben Thread (pdfjsWorker), damit der statische Export keine eigene Worker-Datei ausliefern muss;
// für die kurzen Bp-Event-Blätter (1–3 Seiten) genügt das.
import type { PdfStueck } from "@/lib/bp-import";

type Mit = typeof globalThis & { pdfjsWorker?: unknown };

export async function pdfStuecke(datei: File): Promise<PdfStueck[][]> {
  const pdfjs = await import("pdfjs-dist");
  const g = globalThis as Mit;
  if (!g.pdfjsWorker) g.pdfjsWorker = await import("pdfjs-dist/build/pdf.worker.min.mjs");
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await datei.arrayBuffer()) }).promise;
  const seiten: PdfStueck[][] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const tc = await (await doc.getPage(p)).getTextContent();
    seiten.push(
      tc.items.flatMap((i) => ("str" in i ? [{ str: i.str, x: +i.transform[4].toFixed(1), y: +i.transform[5].toFixed(1), w: +i.width.toFixed(1) }] : [])),
    );
  }
  await doc.cleanup();
  return seiten;
}
