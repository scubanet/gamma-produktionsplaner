import { Button, Notice } from "@/lib/planer";
import { tonVon } from "@/lib/farbe";
import { fehltText, inhaltText, type PackAntwort } from "@/lib/packen-ohne-scan";

/** Antwort auf «Gepackt»: was in welche Kiste gehört, was fehlt, und «Rückgängig». */
export default function GepacktHinweis({ antwort, arbeitet, onZurueck }: { antwort: PackAntwort; arbeitet: boolean; onZurueck: (vorgang: string) => void }) {
  const { vorgang } = antwort;
  return (
    <div className="pl-stack">
      <Notice
        role={antwort.farbe === "rot" ? "alert" : "status"}
        tone={tonVon(antwort.farbe)}
        title={antwort.meldung}
        items={[...(antwort.kisten ?? []).map(inhaltText), ...(antwort.fehlt ?? []).map(fehltText)]}
      />
      {vorgang ? (
        <div className="pl-actions">
          <Button disabled={arbeitet} onClick={() => onZurueck(vorgang)}>Rückgängig</Button>
        </div>
      ) : null}
    </div>
  );
}
