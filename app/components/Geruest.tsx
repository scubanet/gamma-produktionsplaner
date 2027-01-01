"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BILDMARKE, BILDMARKE_MONO, Button, Druckkopf, Notice, Tabs, TopNav, UserMenu } from "@/lib/planer";
import { bereichFarbe, hauptnav, istKuechenSeite, SCANNEN, unternav } from "@/lib/navigation";
import { supabase } from "@/lib/supabase";
import { sichtbar, stufeLabel } from "@/lib/stufe";
import { useSitzung, useStufe } from "./Anmeldung";
import { SchnellsucheKnopf } from "./SchnellsucheKnopf";
import { AuffrischHinweis } from "./AuffrischHinweis";
import { PatisserieRahmen, PatisserieSchalter } from "./Patisserie";

const PRODUKT = "Produktionsplaner";
const KUNDENDRUCK = ["/offerten/druck", "/anlaesse/karte"];

/**
 * Titel im Browser-Tab aus der Überschrift der Seite: «Produktionsliste – Produktionsplaner», beim Rezept dessen Name.
 * Rezepte öffnen in neuen Tabs; ohne das heissen alle Tabs, der Verlauf und Lesezeichen gleich.
 */
function useSeitentitel() {
  useEffect(() => {
    const setzen = () => {
      const h1 = document.querySelector("main h1");
      // Solange die Überschrift lädt (Skelett), bleibt der bisherige Titel.
      if (!h1 || h1.querySelector(".pl-skel")) return;
      // Leerzeichen zusammenziehen wie der Browser beim Lesen von document.title: sonst gälte der Titel nie als gesetzt (Endlosschleife).
      const text = h1.textContent?.replace(/\s+/g, " ").trim();
      const titel = text ? `${text} – ${PRODUKT}` : `${PRODUKT} – GAMMA Catering`;
      if (document.title !== titel) document.title = titel;
    };
    setzen();
    // Die Überschrift ändert sich beim Seitenwechsel und nach dem Laden; Next setzt den Titel beim Wechsel zurück.
    const beobachter = new MutationObserver(setzen);
    beobachter.observe(document.body, { childList: true, subtree: true, characterData: true });
    const kopf = new MutationObserver(setzen);
    kopf.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => {
      beobachter.disconnect();
      kopf.disconnect();
    };
  }, []);
}

/** Zeitpunkt für den Druckkopf: wird vor jedem Druck neu gesetzt. */
function useDruckzeit() {
  const [zeit, setZeit] = useState("");
  useEffect(() => {
    const vorher = () =>
      setZeit(new Intl.DateTimeFormat("de-CH", { timeZone: "Europe/Zurich", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date()).replace(",", ""));
    window.addEventListener("beforeprint", vorher);
    return () => window.removeEventListener("beforeprint", vorher);
  }, []);
  return zeit;
}

export function Geruest({ children }: { children: ReactNode }) {
  const pfad = usePathname();
  const sitzung = useSitzung();
  const stufe = useStufe();
  useSeitentitel();
  const druckzeit = useDruckzeit();
  const router = useRouter();
  // «Scannen» sieht den Leitstand nicht: ihre Startseite ist die Seite «Scannen».
  const zumScannen = stufe === "scannen" && pfad === "/";
  useEffect(() => {
    if (zumScannen) router.replace("/scannen/");
  }, [zumScannen, router]);
  // Scannen am Handy: eigene Fläche ohne die übrige Navigation (Design System, ScanFlaeche).
  if (sichtbar(stufe, pfad) && (pfad === "/scannen" || pfad.startsWith("/scannen/"))) return <div className="pl-root">{children}</div>;
  return (
    <PatisserieRahmen>
    <div className={`pl-app pl-app--top pl-bereich--${bereichFarbe(pfad)}`}>
      {/* Auf jeder Seite: Bereiche, wer angemeldet ist, und abmelden. Nach dem Abmelden leitet <Anmeldung> zur Anmeldeseite. */}
      <TopNav
        brandSrc={BILDMARKE}
        brandMono={BILDMARKE_MONO}
        items={hauptnav(pfad, stufe)}
        actions={
          <>
            {/* Schnellsuche (Cmd/Ctrl+K); «Scannen» sieht nur Packliste und Scan-Fläche und braucht sie nicht. */}
            {stufe !== "scannen" ? <SchnellsucheKnopf stufe={stufe} /> : null}
            {/* Patisserie ein- oder ausblenden (Dominik 19.12.2026): gilt auf allen Seiten, Wahl im Gerät gemerkt. */}
            {stufe !== "scannen" ? <PatisserieSchalter /> : null}
            {/* Scannen ist eine eigene Fläche ohne Navigation: Knopf statt Reiter (Menüstruktur 16.12.2026). */}
            {sichtbar(stufe, SCANNEN) ? <Button href={SCANNEN}>Scannen</Button> : null}
            <UserMenu
              name={(sitzung?.user.user_metadata?.name as string | undefined) || undefined}
              email={sitzung?.user.email}
              onSignOut={() => supabase.auth.signOut()}
            />
          </>
        }
      />
      <Tabs label="Seiten des Bereichs" tone="sunken" items={unternav(pfad, stufe)} />
      {/* Seiten des Tagesgeschäfts mit grösserer Schrift (Küchenmodus des Design Systems). */}
      <main className={istKuechenSeite(pfad) ? "pl-main pl-main--kueche" : "pl-main"}>
        {/* Druckkopf auf internen Blättern; Offerte und Karten gehen an Kunden und haben ihren eigenen Kopf. */}
        {KUNDENDRUCK.some((k) => pfad.startsWith(k)) ? null : <Druckkopf brandSrc={BILDMARKE} brandMono={BILDMARKE_MONO} gedruckt={druckzeit || undefined} von={(sitzung?.user.user_metadata?.name as string | undefined) || sitzung?.user.email || undefined} />}
        {/* Seiten ausserhalb der Stufe gar nicht laden (z.B. über ein Lesezeichen). Die Datenbank sperrt unabhängig davon. */}
        {sichtbar(stufe, pfad) ? children : (
          <>
            <header className="pl-head"><div><h1 className="pl-h1">Nicht freigegeben</h1></div></header>
            <Notice title={`Diese Seite gehört nicht zur Stufe «${stufeLabel(stufe)}»`}>
              Deine Stufe ändert ein Administrator in der Benutzerverwaltung.{" "}
              {stufe === "scannen" ? <Link href="/scannen/">Zum Scannen</Link> : <Link href="/">Zum Leitstand</Link>}
            </Notice>
          </>
        )}
      </main>
      <AuffrischHinweis />
    </div>
    </PatisserieRahmen>
  );
}
