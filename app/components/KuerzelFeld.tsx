"use client";

import { TextField } from "@/lib/planer";
import { kuerzelBereinigen } from "@/lib/kuerzel";

/** Eingabe «Dein Kürzel» über einer Liste zum Abhaken (Heute, Küchenpass). */
export function KuerzelFeld({ id, wert, onChange }: { id: string; wert: string; onChange: (k: string) => void }) {
  return (
    <TextField
      id={id}
      label="Dein Kürzel"
      value={wert}
      autoComplete="off"
      hint="Steht bei jedem Häkchen. Gilt auf diesem Gerät bis heute Abend."
      onChange={(e) => onChange(kuerzelBereinigen((e as { target: HTMLInputElement }).target.value))}
    />
  );
}
