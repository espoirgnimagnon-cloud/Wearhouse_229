/**
 * Générateurs de métadonnées Next.js (SEO Google + Open Graph WhatsApp/Facebook + Twitter Card)
 * pour Wearhouse_229 — Cotonou, Bénin (100 % FCFA / XOF).
 */

import type { Metadata } from "next";
import { getSiteUrl } from "@/lib/config";
import { FABRIC_LABELS, FIT_LABELS } from "@/lib/constants";
import { formatPrice } from "@/lib/utils";
import type { Collection, Product, StoreSettings } from "@/types";

const DEFAULT_HERO_IMAGE = "/images/wearhouse/fighting-68-bears-navy.jpg";

function toAbsoluteUrl(pathOrUrl: string | undefined, siteUrl: string): string {
  const base = siteUrl.replace(/\/+$/, "");
  if (!pathOrUrl) return `${base}${DEFAULT_HERO_IMAGE}`;
  if (pathOrUrl.startsWith("http://") || pathOrUrl.startsWith("https://")) {
    return pathOrUrl;
  }
  const normalizedPath = pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`;
  return `${base}${normalizedPath}`;
}

/**
 * Métadonnées globales du site (layout racine).
 * Optimisées pour Google, WhatsApp, Facebook et Twitter Card.
 */
export function buildSiteMetadata(settings: StoreSettings): Metadata {
  const siteUrl = getSiteUrl();
  const siteName = settings.name.trim() || "Wearhouse_229";
  const tagline = settings.tagline.trim() || "T-shirts Vintage & Baggy · Cotonou, Bénin";
  const defaultTitle = `${siteName} — T-shirts 4 000 FCFA · Pantalons 7 000 FCFA`;
  const description =
    settings.heroSubtitle ||
    "Wearhouse_229 à Cotonou, Bénin. T-shirts vintage & sport à 4 000 FCFA, pantalons baggy à 7 000 FCFA. Visualisez chaque pièce en 3D souple et commandez directement sur WhatsApp.";
  const ogImageUrl = toAbsoluteUrl(settings.heroImageUrl || DEFAULT_HERO_IMAGE, siteUrl);

  return {
    metadataBase: new URL(siteUrl),
    title: {
      default: defaultTitle,
      template: `%s | ${siteName}`,
    },
    description,
    applicationName: siteName,
    keywords: [
      siteName,
      "Wearhouse 229",
      "streetwear Cotonou",
      "friperie vintage Bénin",
      "t-shirts vintage 4000 FCFA",
      "pantalon baggy 7000 FCFA",
      "t-shirt ringer Cotonou",
      "t-shirt raglan Bénin",
      "boutique vêtements Cotonou WhatsApp",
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
    openGraph: {
      type: "website",
      locale: "fr_BJ",
      url: siteUrl,
      siteName,
      title: defaultTitle,
      description,
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: `${siteName} — ${tagline}`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: defaultTitle,
      description,
      images: [ogImageUrl],
    },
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
 * Aperçu riche FCFA pensé pour le partage WhatsApp & Facebook.
 */
export function buildProductMetadata(
  product: Product,
  settings: StoreSettings
): Metadata {
  const siteUrl = getSiteUrl();
  const siteName = settings.name.trim() || "Wearhouse_229";
  const canonicalUrl = `${siteUrl}/produits/${encodeURIComponent(product.slug)}`;
  const primaryImage =
    product.images.find((img) => img.isPrimary) ?? product.images[0];
  const imageUrl = toAbsoluteUrl(primaryImage?.url, siteUrl);
  const priceLabel = formatPrice(product.price, product.currency);
  const fabricLabel = FABRIC_LABELS[product.fabricType];
  const fitLabel = FIT_LABELS[product.fit].toLowerCase();

  const title = `${product.name} — ${priceLabel}`;
  const description = `${product.shortDescription} Matière : ${fabricLabel}, coupe ${fitLabel}. Disponible à Cotonou chez ${siteName} : aperçu 3D souple et commande directe sur WhatsApp.`;

  const ogImages = product.images.slice(0, 4).map((img) => ({
    url: toAbsoluteUrl(img.url, siteUrl),
    width: 1080,
    height: 1080,
    alt: img.alt || product.name,
  }));

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      type: "website",
      locale: "fr_BJ",
      url: canonicalUrl,
      siteName,
      title: `${product.name} (${priceLabel}) | ${siteName}`,
      description,
      images:
        ogImages.length > 0
          ? ogImages
          : [
              {
                url: imageUrl,
                width: 1080,
                height: 1080,
                alt: product.name,
              },
            ],
    },
    twitter: {
      card: "summary_large_image",
      title: `${product.name} — ${priceLabel} | ${siteName}`,
      description,
      images: [imageUrl],
    },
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
 */
export function buildCollectionMetadata(
  collection: Collection,
  settings: StoreSettings
): Metadata {
  const siteUrl = getSiteUrl();
  const siteName = settings.name.trim() || "Wearhouse_229";
  const canonicalUrl = `${siteUrl}/collections/${encodeURIComponent(collection.slug)}`;
  const imageUrl = toAbsoluteUrl(
    collection.heroImageUrl ?? settings.heroImageUrl ?? DEFAULT_HERO_IMAGE,
    siteUrl
  );

  const title = collection.season
    ? `${collection.name} — ${collection.season}`
    : collection.name;
  const description =
    collection.description ||
    `Découvrez la sélection ${collection.name} chez ${siteName} (Cotonou, Bénin) : t-shirts 4 000 FCFA · pantalons baggy 7 000 FCFA.`;

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      type: "website",
      locale: "fr_BJ",
      url: canonicalUrl,
      siteName,
      title: `${title} | ${siteName}`,
      description,
      images: [
        {
          url: imageUrl,
          width: 1080,
          height: 1080,
          alt: `${collection.name} — ${siteName}`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | ${siteName}`,
      description,
      images: [imageUrl],
    },
  };
}
