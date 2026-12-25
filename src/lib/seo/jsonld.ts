/**
 * Générateurs de données structurées Schema.org (JSON-LD) pour Wearhouse_229.
 * Cotonou, Bénin · 100 % FCFA (XOF).
 */

import { getSiteUrl } from "@/lib/config";
import type { Product, StoreOpeningHour, StoreSettings } from "@/types";

export interface BreadcrumbItem {
  name: string;
  path: string;
}

function toAbsoluteUrl(pathOrUrl: string | undefined, siteUrl: string): string {
  const base = siteUrl.replace(/\/+$/, "");
  if (!pathOrUrl) return base;
  if (pathOrUrl.startsWith("http://") || pathOrUrl.startsWith("https://")) {
    return pathOrUrl;
  }
  const normalized = pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`;
  return `${base}${normalized}`;
}

function collectSocialUrls(settings: StoreSettings): string[] {
  const values = Object.values(settings.socials ?? {});
  return values.filter(
    (url): url is string => typeof url === "string" && url.trim().startsWith("http")
  );
}

function buildOpeningHoursStrings(hours: StoreOpeningHour[]): string[] {
  return hours
    .map((entry) => `${entry.days}: ${entry.hours}`)
    .filter((line) => line.trim().length > 0);
}

/**
 * Données structurées Organization pour l'identité Wearhouse_229.
 */
export function buildOrganizationJsonLd(settings: StoreSettings) {
  const siteUrl = getSiteUrl();
  const sameAs = collectSocialUrls(settings);
  const logoUrl = settings.logoUrl
    ? toAbsoluteUrl(settings.logoUrl, siteUrl)
    : toAbsoluteUrl("/images/wearhouse-logo.png", siteUrl);

  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: settings.name || "Wearhouse_229",
    url: siteUrl,
    logo: logoUrl,
    description: settings.tagline || "T-shirts Vintage & Baggy · Cotonou, Bénin",
    email: settings.email,
    telephone: settings.phone,
    contactPoint: [
      {
        "@type": "ContactPoint",
        contactType: "customer service",
        email: settings.email,
        telephone: settings.phone,
        areaServed: "BJ",
        availableLanguage: ["French"],
      },
    ],
    ...(sameAs.length > 0 ? { sameAs } : {}),
  };
}

/**
 * Données structurées ClothingStore / LocalBusiness pour Cotonou, Bénin.
 */
export function buildLocalBusinessJsonLd(settings: StoreSettings) {
  const siteUrl = getSiteUrl();
  const sameAs = collectSocialUrls(settings);
  const image = toAbsoluteUrl(settings.heroImageUrl, siteUrl);
  const countryCode =
    settings.country.toLowerCase().includes("bénin") ||
    settings.country.toLowerCase().includes("benin")
      ? "BJ"
      : settings.country;

  return {
    "@context": "https://schema.org",
    "@type": "ClothingStore",
    name: settings.name || "Wearhouse_229",
    description:
      settings.heroSubtitle ||
      "T-shirts vintage & sport à 4 000 FCFA, pantalons baggy à 7 000 FCFA à Cotonou, Bénin.",
    url: siteUrl,
    image,
    email: settings.email,
    telephone: settings.phone,
    priceRange: "4 000 – 7 000 FCFA",
    currenciesAccepted: settings.currency || "XOF",
    address: {
      "@type": "PostalAddress",
      streetAddress: settings.address || "Cotonou — Livraison rapide partout au Bénin",
      addressLocality: settings.city || "Cotonou",
      addressCountry: countryCode || "BJ",
    },
    areaServed: "Bénin",
    openingHours: buildOpeningHoursStrings(settings.openingHours),
    ...(sameAs.length > 0 ? { sameAs } : {}),
  };
}

/**
 * Données structurées Product (Google Shopping / aperçus enrichis en FCFA).
 */
export function buildProductJsonLd(product: Product, settings: StoreSettings) {
  const siteUrl = getSiteUrl();
  const productUrl = `${siteUrl}/produits/${encodeURIComponent(product.slug)}`;
  const images = product.images.map((img) => toAbsoluteUrl(img.url, siteUrl));
  const availability =
    product.totalStock > 0
      ? "https://schema.org/InStock"
      : "https://schema.org/OutOfStock";

  const colorNames = product.colors.map((c) => c.name);
  const sizeCodes = product.sizes.map((s) => s.code);

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    sku: product.sku,
    description: product.description,
    image: images,
    url: productUrl,
    material: product.composition,
    ...(colorNames.length > 0 ? { color: colorNames.join(", ") } : {}),
    ...(sizeCodes.length > 0 ? { size: sizeCodes.join(", ") } : {}),
    brand: {
      "@type": "Brand",
      name: settings.name || "Wearhouse_229",
    },
    offers: {
      "@type": "Offer",
      url: productUrl,
      priceCurrency: product.currency || "XOF",
      price: product.price,
      availability,
      itemCondition: "https://schema.org/NewCondition",
      seller: {
        "@type": "Organization",
        name: settings.name || "Wearhouse_229",
      },
    },
  };
}

/**
 * Données structurées BreadcrumbList pour le fil d'Ariane Google.
 */
export function buildBreadcrumbJsonLd(items: BreadcrumbItem[]) {
  const siteUrl = getSiteUrl();

  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: toAbsoluteUrl(item.path, siteUrl),
    })),
  };
}
