"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check, Heart, ShoppingBag, Trash2 } from "lucide-react";
import { Button } from "@/components/ui";
import { API_ROUTES, ROUTES } from "@/lib/constants";
import { formatPrice } from "@/lib/utils";
import { useCartStore } from "@/store/cart-store";
import { useWishlistStore } from "@/store/wishlist-store";
import type { ApiResponse, Product } from "@/types";

const emptySubscribe = () => () => {};

export default function WishlistPage() {
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const [catalog, setCatalog] = useState<Product[]>([]);
  const [addedId, setAddedId] = useState<string | null>(null);

  const items = useWishlistStore((s) => s.items);
  const removeItem = useWishlistStore((s) => s.removeItem);
  const clearWishlist = useWishlistStore((s) => s.clearWishlist);
  const addToCart = useCartStore((s) => s.addItem);
  const setCartOpen = useCartStore((s) => s.setOpen);

  useEffect(() => {
    fetch(`${API_ROUTES.products}?pageSize=48`)
      .then((res) => res.json())
      .then((json: ApiResponse<Product[]>) => {
        if (json.ok) {
          setCatalog(json.data);
        }
      })
      .catch(() => {
        // Garde les infos persistées localement si l'API est indisponible
      });
  }, []);

  if (!mounted) {
    return (
      <div className="mv-container py-20">
        <div className="h-10 w-56 mv-skeleton" />
      </div>
    );
  }

  const handleAddToCart = (productId: string) => {
    const product = catalog.find((p) => p.id === productId);
    const wish = items.find((i) => i.productId === productId);
    if (!wish) return;

    if (product) {
      const color = product.colors.find((c) => c.isDefault) ?? product.colors[0];
      const size = product.sizes[0];
      const variant =
        product.variants.find(
          (v) => v.colorId === color?.id && v.sizeId === size?.id
        ) ?? product.variants[0];
      const image =
        product.images.find((i) => i.isPrimary)?.url ??
        product.images[0]?.url ??
        wish.imageUrl;

      addToCart({
        productId: product.id,
        variantId: variant?.id ?? `${product.id}-default`,
        slug: product.slug,
        sku: variant?.sku ?? product.sku,
        name: product.name,
        price: variant?.price ?? product.price,
        currency: product.currency,
        quantity: 1,
        colorId: color?.id ?? "default",
        colorName: color?.name ?? "Standard",
        colorHex: color?.hex ?? "#1C1B19",
        sizeId: size?.id ?? "default",
        sizeCode: size?.code ?? "L",
        imageUrl: image,
        fabricType: product.fabricType,
        maxStock: Math.max(1, variant?.stock ?? product.totalStock ?? 5),
      });
    } else {
      addToCart({
        productId: wish.productId,
        variantId: `${wish.productId}-default`,
        slug: wish.slug,
        sku: wish.slug.toUpperCase(),
        name: wish.name,
        price: wish.price,
        currency: wish.currency,
        quantity: 1,
        colorId: "default",
        colorName: "Standard",
        colorHex: "#1C1B19",
        sizeId: "default",
        sizeCode: "L",
        imageUrl: wish.imageUrl,
        fabricType: "wool",
        maxStock: 5,
      });
    }

    setAddedId(productId);
    setCartOpen(true);
    window.setTimeout(() => setAddedId(null), 1800);
  };

  return (
    <div className="bg-alabaster">
      <section className="border-b border-border bg-cream/40 py-12 lg:py-16">
        <div className="mv-container flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="mv-eyebrow text-brass-dark">Votre sélection</p>
            <h1 className="mv-h1 mt-2 text-obsidian">Favoris</h1>
            <p className="mt-2 text-[14px] text-taupe">
              {items.length === 0
                ? "Aucune pièce enregistrée pour le moment."
                : `${items.length} pièce${items.length > 1 ? "s" : ""} sauvegardée${items.length > 1 ? "s" : ""} sur cet appareil.`}
            </p>
          </div>
          {items.length > 0 && (
            <button
              type="button"
              onClick={clearWishlist}
              className="font-sans text-[11px] uppercase tracking-[0.14em] text-taupe underline-offset-4 hover:text-danger hover:underline"
            >
              Tout supprimer
            </button>
          )}
        </div>
      </section>

      <section className="mv-container py-12 lg:py-16">
        {items.length === 0 ? (
          <div className="border border-border bg-cream/40 px-6 py-20 text-center">
            <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center border border-border bg-ivory text-taupe">
              <Heart className="h-6 w-6" strokeWidth={1.3} aria-hidden="true" />
            </div>
            <h2 className="mv-h2 text-obsidian">
              Enregistrez vos pièces préférées
            </h2>
            <p className="mx-auto mt-2 max-w-md text-[14px] text-taupe">
              Cliquez sur le cœur d’une fiche ou d’une carte produit pour retrouver vos coups de cœur et préparer votre visite en boutique.
            </p>
            <Link
              href={ROUTES.boutique}
              className="mt-7 inline-flex h-12 items-center gap-2 border border-obsidian bg-obsidian px-8 font-sans text-[11.5px] font-medium uppercase tracking-[0.16em] text-alabaster transition-colors hover:bg-obsidian-soft"
            >
              Explorer la boutique
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {items.map((item) => {
              const isAdded = addedId === item.productId;
              return (
                <article
                  key={item.productId}
                  className="flex flex-col border border-border bg-ivory"
                >
                  <div className="relative aspect-[3/4] w-full overflow-hidden bg-studio">
                    <Link href={ROUTES.productDetail(item.slug)}>
                      <Image
                        src={item.imageUrl}
                        alt={item.name}
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                        className="object-cover transition-transform duration-500 hover:scale-[1.03]"
                      />
                    </Link>
                    <button
                      type="button"
                      onClick={() => removeItem(item.productId)}
                      aria-label={`Retirer ${item.name} des favoris`}
                      className="absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center border border-border bg-ivory/95 text-obsidian transition-colors hover:border-danger hover:text-danger"
                    >
                      <Trash2 className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                    </button>
                  </div>

                  <div className="flex flex-1 flex-col p-4">
                    <Link
                      href={ROUTES.productDetail(item.slug)}
                      className="font-serif text-[1.28rem] leading-snug text-obsidian hover:text-brass-dark"
                    >
                      {item.name}
                    </Link>
                    <p className="mt-1 font-sans text-[14px] font-medium text-obsidian">
                      {formatPrice(item.price, item.currency)}
                    </p>

                    <div className="mt-auto pt-4">
                      <Button
                        variant="primary"
                        size="sm"
                        fullWidth
                        onClick={() => handleAddToCart(item.productId)}
                        leftIcon={
                          isAdded ? (
                            <Check className="h-3.5 w-3.5" />
                          ) : (
                            <ShoppingBag className="h-3.5 w-3.5" />
                          )
                        }
                      >
                        {isAdded ? "Ajouté" : "Ajouter au panier"}
                      </Button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
