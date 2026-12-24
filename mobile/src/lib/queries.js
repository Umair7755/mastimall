import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { api, query } from "./api";

export function useHero() {
  return useQuery({
    queryKey: ["hero"],
    queryFn: () => api("/settings/hero"),
    select: (data) => (data.slides || []).filter((slide) => slide.active !== false),
    staleTime: 10 * 60 * 1000,
  });
}

/** Admin → Sale banner (null when switched off or not set). */
export function useSaleBanner() {
  return useQuery({
    queryKey: ["sale-banner"],
    queryFn: () => api("/settings/banner"),
    select: (data) => data?.banner || null,
    staleTime: 5 * 60 * 1000,
  });
}

export function useDepartments() {
  return useQuery({
    queryKey: ["departments"],
    queryFn: () => api("/departments?withCategories=1"),
    select: (data) => (data.departments || []).filter((d) => d.active !== false),
    staleTime: 10 * 60 * 1000,
  });
}

export function useHomeSettings() {
  return useQuery({ queryKey: ["home"], queryFn: () => api("/settings/home"), staleTime: 10 * 60 * 1000 });
}

/** One row of products (e.g. deals, new arrivals). */
export function useProductRow(params, limit = 10) {
  return useQuery({
    queryKey: ["products-row", params, limit],
    queryFn: () => api(`/products?${query({ ...params, limit, page: 1 })}`),
    select: (data) => data.items || [],
  });
}

/** Paged product list for the listing screen (endless scroll). */
export function useProductList(params) {
  return useInfiniteQuery({
    queryKey: ["products", params],
    queryFn: ({ pageParam }) => api(`/products?${query({ ...params, limit: 20, page: pageParam })}`),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.pages ? last.page + 1 : undefined),
  });
}

export function useProduct(slug) {
  return useQuery({
    queryKey: ["product", slug],
    queryFn: () => api(`/products/${encodeURIComponent(slug)}`),
    enabled: Boolean(slug),
  });
}
