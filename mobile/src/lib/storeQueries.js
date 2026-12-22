import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { api, query } from "./api";

/** Calls that need the signed-in customer (Bearer token, the same JWT the website keeps in its cookie). */
export function authed(path, token, options = {}) {
  return api(path, { ...options, headers: { ...(options.headers || {}), Authorization: `Bearer ${token}` } });
}

/** Delivery fees and the free-delivery amount, set by the admin (same as the website's useCheckoutSettings). */
export function useCheckoutSettings() {
  const result = useQuery({
    queryKey: ["checkout-settings"],
    queryFn: () => api("/settings/checkout"),
    staleTime: 10 * 60 * 1000,
  });
  const data = result.data || {};
  const nearCities = data.nearCities?.length ? data.nearCities : ["Karachi", "Lahore", "Islamabad", "Rawalpindi"];
  return {
    freeShippingAt: Number(data.freeShippingAt) || 3000,
    nearFee: Number(data.nearFee) || 200,
    farFee: Number(data.farFee) || 250,
    nearCities,
    nearCitiesLabel: joinList(nearCities),
    loaded: Boolean(result.data),
  };
}

function joinList(list) {
  if (list.length <= 1) return list[0] || "";
  if (list.length === 2) return `${list[0]} and ${list[1]}`;
  return `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`;
}

/** Newest reviews across the store, with the overall summary (website /reviews). */
export function useStoreReviews(limit = 12) {
  return useInfiniteQuery({
    queryKey: ["store-reviews", limit],
    queryFn: ({ pageParam }) => api(`/reviews?${query({ page: pageParam, limit })}`),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.pages ? last.page + 1 : undefined),
  });
}

/** Search suggestions while typing (2+ letters). */
export function useSuggest(text) {
  const q = String(text || "").trim();
  return useQuery({
    queryKey: ["suggest", q.toLowerCase()],
    queryFn: () => api(`/search/suggest?${query({ q })}`),
    enabled: q.length >= 2,
    select: (data) => data.items || [],
    staleTime: 60 * 1000,
    placeholderData: (previous) => previous,
  });
}

export const DEFAULT_REWARD_SETTINGS = {
  enabled: true,
  perStage: 10,
  dailyCap: 30,
  monthlyCap: 200,
  maxPercent: 10,
  minOrder: 1000,
  expiryDays: 60,
};

/** Play & Earn: the rules for everyone, and the wallet when signed in. status: loading | guest | ready | unavailable */
export function useRewards(token) {
  const settings = useQuery({
    queryKey: ["reward-settings"],
    queryFn: () => api("/rewards/settings"),
    staleTime: 10 * 60 * 1000,
  });
  const me = useQuery({
    queryKey: ["rewards-me", token || ""],
    queryFn: () => authed("/rewards/me", token),
    enabled: Boolean(token),
    staleTime: 0,
    retry: (count, error) => error?.status !== 401 && count < 1,
  });
  const merged = { ...DEFAULT_REWARD_SETTINGS, ...(settings.data?.settings || {}), ...(me.data?.settings || {}) };
  let status = "guest";
  if (token) {
    if (me.isLoading) status = "loading";
    else if (me.data) status = "ready";
    else if (me.error?.status === 401) status = "guest";
    else status = "unavailable";
  } else if (settings.isLoading) {
    status = "loading";
  }
  return {
    status,
    settings: merged,
    summary: me.data || null,
    refresh: () => Promise.all([settings.refetch(), token ? me.refetch() : null]),
  };
}
