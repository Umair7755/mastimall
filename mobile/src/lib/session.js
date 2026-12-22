import { getAuthToken, useAuth } from "../store/auth";

/** { token, user } of the signed-in customer (nulls for a guest). Re-renders on sign in / out. */
export function useSession() {
  const token = useAuth((state) => state.token || null);
  const user = useAuth((state) => state.user || null);
  return { token, user };
}

export function getSessionToken() {
  return getAuthToken() || null;
}
