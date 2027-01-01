"use client";

import { Notice } from "@/lib/planer";
import { hinweiseGruppieren, type Pruefhinweis } from "@/lib/anlass";

/**
 * Vollständigkeit des Anlasses (View anlass_pruefhinweis): was fehlt, damit Produktion, Einkauf und Packliste rechnen.
 * Prüfhinweise sperren nichts. Bei offener Systemzuteilung führt ein Link zur Systemzuteilung des Anlasses.
 */
export function Vollstaendigkeit({ hinweise, anlassId, kleinanlass }: { hinweise: Pruefhinweis[]; anlassId: string; kleinanlass: boolean }) {
  if (!hinweise.length) return <p className="pl-small">Vollständig: alle Services mit Datum, Gästen und Menü, alle Komponenten mit Menge und Systemzuteilung.</p>;
  const gruppen = hinweiseGruppieren(hinweise);
  const zuteilung = kleinanlass ? `/systemzuteilung/?anlass=${anlassId}` : "/systemzuteilung/";
  return (
    <Notice
      role="status"
      title={`Noch nicht vollständig: ${hinweise.length} ${hinweise.length === 1 ? "Hinweis" : "Hinweise"}`}
      items={gruppen.map((g) => (
        <span key={g.code}>
          <strong>{g.text}</strong>
          {g.anzahl > 1 ? ` (${g.anzahl})` : ""}
          {g.beispiele.length ? `: ${g.beispiele.join("; ")}${g.weitere ? ` und ${g.weitere} weitere` : ""}` : ""}
          {g.code === "gericht_ohne_komponenten" ? <> · <a href={`/anlaesse/fuellen/?id=${anlassId}`}>Gerichte ergänzen</a></> : null}
          {g.code === "zuteilung_offen" ? <> · <a href={zuteilung}>Systemzuteilung öffnen</a></> : null}
        </span>
      ))}
    >
      Prüfhinweise, sie sperren nichts.
    </Notice>
  );
}
