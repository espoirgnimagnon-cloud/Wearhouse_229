import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Wearhouse_229 — Vintage Streetwear & Sportswear · Cotonou",
    short_name: "Wearhouse_229",
    description:
      "Boutique vintage streetwear & sportswear basée à Cotonou, Bénin. Pièces sélectionnées en FCFA avec studio 3D interactif et commande rapide via WhatsApp.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F5F7FA",
    theme_color: "#0F1A2B",
    lang: "fr",
    categories: ["shopping", "fashion", "lifestyle"],
    icons: [
      {
        src: "/favicon.ico",
        sizes: "any",
        type: "image/x-icon",
      },
    ],
  };
}
