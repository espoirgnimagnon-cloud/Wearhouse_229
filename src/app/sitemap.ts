import type { MetadataRoute } from "next";
import { SEED_COLLECTIONS, SEED_PRODUCTS } from "@/data/catalog-seed";
import { getSiteUrl } from "@/lib/config";

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getSiteUrl().replace(/\/+$/, "");
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${siteUrl}/`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 1.0,
    },
    {
      url: `${siteUrl}/boutique`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${siteUrl}/visualisation`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.95,
    },
    {
      url: `${siteUrl}/collections`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${siteUrl}/contact`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${siteUrl}/panier`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.3,
    },
    {
      url: `${siteUrl}/favoris`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.3,
    },
  ];

  const collectionRoutes: MetadataRoute.Sitemap = SEED_COLLECTIONS.filter(
    (collection) => collection.isActive
  ).map((collection) => ({
    url: `${siteUrl}/collections/${encodeURIComponent(collection.slug)}`,
    lastModified: collection.updatedAt ? new Date(collection.updatedAt) : now,
    changeFrequency: "weekly",
    priority: 0.85,
  }));

  const productRoutes: MetadataRoute.Sitemap = SEED_PRODUCTS.filter(
    (product) => product.isActive
  ).map((product) => ({
    url: `${siteUrl}/produits/${encodeURIComponent(product.slug)}`,
    lastModified: product.updatedAt ? new Date(product.updatedAt) : now,
    changeFrequency: "weekly",
    priority: product.isFeatured ? 0.85 : 0.75,
  }));

  return [...staticRoutes, ...collectionRoutes, ...productRoutes];
}
