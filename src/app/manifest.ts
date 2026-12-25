import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "WEARHOUSE_229 — Vintage Streetwear & Sportswear · Cotonou",
    short_name: "WEARHOUSE_229",
    description:
      "Boutique vintage streetwear & sportswear basée à Cotonou, Bénin. Pièces sélectionnées en FCFA avec studio 3D interactif et commande rapide via WhatsApp.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#FFFFFF",
    theme_color: "#2E0537",
    lang: "fr",
    categories: ["shopping", "fashion", "lifestyle"],
    icons: [
      {
        src: "/favicon.ico",
        sizes: "16x16 32x32 48x48",
        type: "image/x-icon",
      },
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
