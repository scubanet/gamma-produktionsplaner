import { zweck } from "@/lib/seitenzweck";

/** Ein Satz unter dem Seitentitel: wofür die Seite da ist. Nicht im Druck. */
export function Seitenzweck({ seite }: { seite: string }) {
  const text = zweck(seite);
  return text ? <div className="pl-sub pl-print-hide">{text}</div> : null;
}
