import { Fragment } from "react";
import { Chip } from "@/lib/planer";
import { lagerTeile } from "@/lib/farbe";

/** Konservierung oder Lagerung als Text, die Lagerart (TK, 0–2 °C, Economat) als farbiger Chip. */
export function LagerText({ text }: { text: string }) {
  return (
    <>
      {lagerTeile(text).map((t, i, alle) => (
        <Fragment key={i}>
          {t.art ? <>{i ? " " : ""}<Chip kind={t.art}>{t.text}</Chip></> : `${alle[i - 1]?.art ? " " : t.trenner}${t.text}`}
        </Fragment>
      ))}
    </>
  );
}
