import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { productImage } from "../lib/api";

/** Cart lines keep a price snapshot for display; the server prices the order at checkout. */
export const useCart = create(
  persist(
    (set) => ({
      items: [],
      add: (product, qty = 1) =>
        set((state) => {
          const items = [...state.items];
          const index = items.findIndex((item) => item.productId === product.id);
          const current = index >= 0 ? items[index].qty : 0;
          const cap = Math.min(20, product.stock > 0 ? product.stock : 20);
          const line = {
            productId: product.id,
            slug: product.slug,
            title: product.title,
            image: productImage(product),
            price: Number(product.price) || 0,
            currentPrice: Number(product.currentPrice ?? product.price) || 0,
            stock: product.stock,
            qty: Math.min(cap, current + qty),
          };
          if (index >= 0) items[index] = line;
          else items.unshift(line);
          return { items };
        }),
      setQty: (productId, qty) =>
        set((state) => ({
          items:
            qty < 1
              ? state.items.filter((item) => item.productId !== productId)
              : state.items.map((item) =>
                  item.productId === productId
                    ? { ...item, qty: Math.min(Math.min(20, item.stock > 0 ? item.stock : 20), qty) }
                    : item
                ),
        })),
      remove: (productId) => set((state) => ({ items: state.items.filter((item) => item.productId !== productId) })),
      clear: () => set({ items: [] }),
    }),
    { name: "mastimall-cart", storage: createJSONStorage(() => AsyncStorage) }
  )
);

export const cartCount = (state) => state.items.reduce((sum, item) => sum + item.qty, 0);
export const cartSubtotal = (state) => state.items.reduce((sum, item) => sum + item.currentPrice * item.qty, 0);
