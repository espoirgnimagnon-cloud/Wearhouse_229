import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth/admin-session";
import { getProducts, createProduct } from "@/lib/data/repository";
import { createProductSchema, formatZodErrors } from "@/lib/validation/schemas";
import type { FabricType, GarmentSilhouette, ProductFilters, ProductSortOption } from "@/types";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const includeInactiveParam = sp.get("includeInactive") === "true";

    // Seul un administrateur peut lister les produits inactifs/brouillons
    let includeInactive = false;
    if (includeInactiveParam) {
      const auth = await requireAdminSession();
      includeInactive = auth.ok;
    }

    const filters: ProductFilters = {
      query: sp.get("q") ?? sp.get("query") ?? undefined,
      categorySlug: sp.get("category") ?? sp.get("categorySlug") ?? undefined,
      collectionId: sp.get("collection") ?? sp.get("collectionId") ?? undefined,
      fabricType: (sp.get("fabric") ?? sp.get("fabricType") ?? undefined) as FabricType | undefined,
      silhouette: (sp.get("silhouette") ?? undefined) as GarmentSilhouette | undefined,
      colorSlug: sp.get("color") ?? sp.get("colorSlug") ?? undefined,
      sizeCode: sp.get("size") ?? sp.get("sizeCode") ?? undefined,
      minPrice: sp.get("minPrice") ? Number(sp.get("minPrice")) : undefined,
      maxPrice: sp.get("maxPrice") ? Number(sp.get("maxPrice")) : undefined,
      inStockOnly: sp.get("inStock") === "true" || sp.get("inStockOnly") === "true",
      has3DModelOnly: sp.get("has3d") === "true" || sp.get("has3DModelOnly") === "true",
      featuredOnly: sp.get("featured") === "true" || sp.get("featuredOnly") === "true",
      newOnly: sp.get("new") === "true" || sp.get("newOnly") === "true",
      includeInactive,
      sort: (sp.get("sort") ?? "featured") as ProductSortOption,
      page: sp.get("page") ? Number(sp.get("page")) : 1,
      pageSize: sp.get("pageSize") ? Number(sp.get("pageSize")) : 12,
    };

    const result = await getProducts(filters);
    return NextResponse.json({
      ok: true,
      data: result.data.items,
      meta: {
        source: result.source,
        warning: result.warning,
        count: result.data.total,
        page: result.data.page,
        pageSize: result.data.pageSize,
        totalPages: result.data.totalPages,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur serveur lors du chargement des produits.";
    return NextResponse.json(
      { ok: false, error: { code: "PRODUCTS_FETCH_FAILED", message } },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = createProductSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "VALIDATION_ERROR",
            message: "Les données du produit sont invalides.",
            details: formatZodErrors(parsed.error),
          },
        },
        { status: 400 },
      );
    }

    const result = await createProduct(parsed.data);
    return NextResponse.json(
      {
        ok: true,
        data: result.data,
        meta: {
          source: result.source,
          warning: result.warning,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Impossible de créer le produit.";
    return NextResponse.json(
      { ok: false, error: { code: "PRODUCT_CREATE_FAILED", message } },
      { status: 500 },
    );
  }
}
