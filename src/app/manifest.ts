import type { MetadataRoute } from "next";
import { BASE } from "@/domain/palette";

/** L'app si installa sulla schermata home e si apre a schermo intero. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Territorial Quest",
    short_name: "TQuest",
    description: "Ricerca sul campo cooperativa: si esplora un territorio insieme, i dati raccolti diventano una mappa viva.",
    lang: "it",
    id: "/",
    // dall'icona si torna all'ultima campagna aperta (vedi /app)
    start_url: "/app",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    categories: ["education", "games", "navigation"],
    shortcuts: [
      { name: "Entra con un codice", short_name: "Entra", url: "/entra", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
      { name: "Le mie campagne", short_name: "Campagne", url: "/studio", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
    ],
    orientation: "portrait",
    background_color: BASE.paper,
    theme_color: BASE.ink,
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
