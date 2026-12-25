/**
 * Générateurs de métadonnées Next.js (SEO + aperçu de partage minimaliste).
 *
 * Préférence explicite du propriétaire :
 * lorsqu'un lien Wearhouse_229 est partagé (WhatsApp, Facebook, Telegram, iMessage, X…),
 * seul le logo de la marque s'affiche — aucune description ni photo produit.
 */

import type { Metadata } from "next";
import { getSiteUrl } from "@/lib/config";
import { FABRIC_LABELS, FIT_LABELS } from "@/lib/constants";
import { formatPrice } from "@/lib/utils";
import type { Collection, Product, StoreSettings } from "@/types";

export const OG_LOGO_PATH = "/images/wearhouse-og-logo.png";

function toAbsoluteUrl(pathOrUrl: string | undefined, siteUrl: string): string {
  const base = siteUrl.replace(/\/+$/, "");
  if (!pathOrUrl) return `${base}${OG_LOGO_PATH}`;
  if (pathOrUrl.startsWith("http://") || pathOrUrl.startsWith("https://")) {
    return pathOrUrl;
  }
  const normalizedPath = pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`;
  return `${base}${normalizedPath}`;
}

function buildLogoOnlySocial(siteName: string, url: string, siteUrl: string) {
  const logoUrl = toAbsoluteUrl(OG_LOGO_PATH, siteUrl);

  return {
    openGraph: {
      type: "website" as const,
      locale: "fr_BJ",
      url,
      siteName,
      title: siteName,
      description: "",
      images: [
        {
          url: logoUrl,
          width: 1200,
          height: 630,
          type: "image/png",
          alt: siteName,
        },
      ],
    },
    twitter: {
      card: "summary_large_image" as const,
      title: siteName,
      description: "",
      images: [logoUrl],
    },
  };
}

/**
 * Métadonnées globales du site (layout racine).
 * Aperçu de partage : logo Wearhouse_229 uniquement, sans description.
 */
export function buildSiteMetadata(settings: StoreSettings): Metadata {
  const siteUrl = getSiteUrl();
  const siteName = settings.name.trim() || "Wearhouse_229";
  const social = buildLogoOnlySocial(siteName, siteUrl, siteUrl);

  return {
    metadataBase: new URL(siteUrl),
    title: {
      default: siteName,
      template: `%s | ${siteName}`,
    },
    description: "",
    applicationName: siteName,
    keywords: [
      siteName,
      "Wearhouse 229",
      "streetwear Cotonou",
      "vintage Bénin",
      "t-shirts vintage 4000 FCFA",
      "pantalon baggy 7000 FCFA",
    ],
    authors: [{ name: siteName }],
    creator: siteName,
    publisher: siteName,
    formatDetection: {
      email: false,
      address: false,
      telephone: false,
    },
    alternates: {
      canonical: siteUrl,
      languages: {
        "fr-BJ": siteUrl,
        "fr-FR": siteUrl,
      },
    },
    ...social,
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-video-preview": -1,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
  };
}

/**
 * Métadonnées dédiées à une fiche produit Wearhouse_229.
 * Aperçu de partage : logo Wearhouse_229 uniquement, sans description.
 */
export function buildProductMetadata(
  product: Product,
  settings: StoreSettings
): Metadata {
  const siteUrl = getSiteUrl();
  const siteName = settings.name.trim() || "Wearhouse_229";
  const canonicalUrl = `${siteUrl}/produits/${encodeURIComponent(product.slug)}`;
  const priceLabel = formatPrice(product.price, product.currency);
  const fabricLabel = FABRIC_LABELS[product.fabricType];
  const fitLabel = FIT_LABELS[product.fit].toLowerCase();
  const social = buildLogoOnlySocial(siteName, canonicalUrl, siteUrl);

  return {
    title: `${product.name} — ${priceLabel}`,
    description: `${product.name} (${fabricLabel}, coupe ${fitLabel}) — ${priceLabel}.`,
    alternates: {
      canonical: canonicalUrl,
    },
    ...social,
    other: {
      "product:price:amount": String(product.price),
      "product:price:currency": product.currency,
      "product:availability": product.totalStock > 0 ? "in stock" : "out of stock",
      "product:brand": siteName,
      "product:retailer_item_id": product.sku,
    },
  };
}

/**
 * Métadonnées dédiées à une page de collection Wearhouse_229.
 * Aperçu de partage : logo Wearhouse_229 uniquement, sans description.
 */
export function buildCollectionMetadata(
  collection: Collection,
  settings: StoreSettings
): Metadata {
  const siteUrl = getSiteUrl();
  const siteName = settings.name.trim() || "Wearhouse_229";
  const canonicalUrl = `${siteUrl}/collections/${encodeURIComponent(collection.slug)}`;
  const title = collection.season
    ? `${collection.name} — ${collection.season}`
    : collection.name;
  const social = buildLogoOnlySocial(siteName, canonicalUrl, siteUrl);

  return {
    title,
    description: "",
    alternates: {
      canonical: canonicalUrl,
    },
    ...social,
  };
}
