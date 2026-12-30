import path from "node:path";
import type { NextConfig } from "next";

// Statischer Export (Ordner out/) für gamma.atoll-os.com: kein eigener App-Server.
// Root eine Ebene höher, damit design-system/ aus dem Repo eingebunden werden kann.
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  // Trennt den Zwischenspeicher der Seiten nach Version (lib/zwischenspeicher.ts): neue App, kein alter Aufbau der Daten.
  env: { NEXT_PUBLIC_VERSION: process.env.GITHUB_SHA ?? "lokal" },
  turbopack: { root: path.join(__dirname, "..") },
};

export default nextConfig;
