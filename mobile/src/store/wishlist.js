import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { productImage } from "../lib/api";

export const useWishlist = create(
  persist(
    (set, get) => ({
      items: [],
      has: (id) => get().items.some((item) => item.id === id),
      toggle: (product) =>
        set((state) =>
          state.items.some((item) => item.id === product.id)
            ? { items: state.items.filter((item) => item.id !== product.id) }
            : {
                items: [
                  {
                    id: product.id,
                    slug: product.slug,
                    title: product.title,
                    image: productImage(product),
                    price: product.price,
                    currentPrice: product.currentPrice ?? product.price,
                    inStock: product.inStock,
                  },
                  ...state.items,
                ].slice(0, 100),
              }
        ),
    }),
    { name: "mastimall-wishlist", storage: createJSONStorage(() => AsyncStorage) }
  )
);

/** Recent searches on this phone. */
export const useRecentSearches = create(
  persist(
    (set) => ({
      terms: [],
      add: (term) =>
        set((state) => {
          const text = String(term || "").trim();
          if (!text) return state;
          return { terms: [text, ...state.terms.filter((t) => t.toLowerCase() !== text.toLowerCase())].slice(0, 8) };
        }),
      clear: () => set({ terms: [] }),
    }),
    { name: "mastimall-recent-searches", storage: createJSONStorage(() => AsyncStorage) }
  )
);
