"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { STORAGE_KEYS } from "@/lib/constants";
import type { CartItem } from "@/types";

export type AddCartItemInput = Omit<CartItem, "id" | "quantity"> & {
  quantity?: number;
};

interface CartStoreState {
  items: CartItem[];
  isOpen: boolean;
  setOpen: (open: boolean) => void;
  toggleOpen: () => void;
  addItem: (item: AddCartItemInput) => void;
  removeItem: (variantId: string) => void;
  updateQuantity: (variantId: string, quantity: number) => void;
  clearCart: () => void;
  getSubtotal: () => number;
  getItemCount: () => number;
}

export const useCartStore = create<CartStoreState>()(
  persist(
    (set, get) => ({
      items: [],
      isOpen: false,

      setOpen: (open) => set({ isOpen: open }),

      toggleOpen: () => set((state) => ({ isOpen: !state.isOpen })),

      addItem: (input) => {
        const qtyToAdd = Math.max(1, Math.floor(input.quantity ?? 1));
        set((state) => {
          const existingIndex = state.items.findIndex(
            (i) => i.variantId === input.variantId,
          );

          if (existingIndex !== -1) {
            const nextItems = state.items.slice();
            const existing = nextItems[existingIndex];
            const maxAllowed = Math.max(1, existing.maxStock || input.maxStock || 99);
            nextItems[existingIndex] = {
              ...existing,
              quantity: Math.min(maxAllowed, existing.quantity + qtyToAdd),
            };
            return { items: nextItems };
          }

          const maxAllowed = Math.max(1, input.maxStock || 99);
          const newItem: CartItem = {
            ...input,
            id: `${input.productId}:${input.variantId}`,
            quantity: Math.min(maxAllowed, qtyToAdd),
          };
          return { items: [...state.items, newItem] };
        });
      },

      removeItem: (variantId) =>
        set((state) => ({
          items: state.items.filter(
            (i) => i.variantId !== variantId && i.id !== variantId,
          ),
        })),

      updateQuantity: (variantId, quantity) =>
        set((state) => {
          const nextQty = Math.floor(quantity);
          if (nextQty <= 0) {
            return {
              items: state.items.filter(
                (i) => i.variantId !== variantId && i.id !== variantId,
              ),
            };
          }

          return {
            items: state.items.map((item) => {
              if (item.variantId !== variantId && item.id !== variantId) {
                return item;
              }
              const maxAllowed = Math.max(1, item.maxStock || 99);
              return {
                ...item,
                quantity: Math.min(maxAllowed, nextQty),
              };
            }),
          };
        }),

      clearCart: () => set({ items: [] }),

      getSubtotal: () =>
        get().items.reduce((sum, item) => sum + item.price * item.quantity, 0),

      getItemCount: () =>
        get().items.reduce((sum, item) => sum + item.quantity, 0),
    }),
    {
      name: STORAGE_KEYS.cart,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ items: state.items }),
    },
  ),
);
