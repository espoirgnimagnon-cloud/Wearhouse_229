"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { STORAGE_KEYS } from "@/lib/constants";
import type { WishlistItem } from "@/types";

export type AddWishlistItemInput = Omit<WishlistItem, "addedAt">;

interface WishlistStoreState {
  items: WishlistItem[];
  addItem: (item: AddWishlistItemInput) => void;
  removeItem: (productId: string) => void;
  toggleItem: (item: AddWishlistItemInput) => void;
  hasItem: (productId: string) => boolean;
  clearWishlist: () => void;
}

export const useWishlistStore = create<WishlistStoreState>()(
  persist(
    (set, get) => ({
      items: [],

      addItem: (input) =>
        set((state) => {
          if (state.items.some((i) => i.productId === input.productId)) {
            return state;
          }
          return {
            items: [
              {
                ...input,
                addedAt: new Date().toISOString(),
              },
              ...state.items,
            ],
          };
        }),

      removeItem: (productId) =>
        set((state) => ({
          items: state.items.filter((i) => i.productId !== productId),
        })),

      toggleItem: (input) => {
        if (get().hasItem(input.productId)) {
          get().removeItem(input.productId);
        } else {
          get().addItem(input);
        }
      },

      hasItem: (productId) =>
        get().items.some((item) => item.productId === productId),

      clearWishlist: () => set({ items: [] }),
    }),
    {
      name: STORAGE_KEYS.wishlist,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ items: state.items }),
    },
  ),
);
