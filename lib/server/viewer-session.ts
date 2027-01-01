import "server-only";

import { cookies } from "next/headers";

import { getApiBaseUrl } from "@/lib/get-api-base-url";

export const ACCESS_COOKIE = "zuimi_viewer_access";
export const REFRESH_COOKIE = "zuimi_viewer_refresh";

const cookieOptions = (maxAge: number) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  // Lax: viewers come back from the payment page and from shared film links.
  sameSite: "lax" as const,
  path: "/",
  maxAge,
});

export const backendUrl = (path: string) =>
  `${getApiBaseUrl()}${path.startsWith("/") ? path : `/${path}`}`;

export async function setViewerSession(access: string, refresh: string) {
  const store = await cookies();
  store.set(ACCESS_COOKIE, access, cookieOptions(15 * 60));
  store.set(REFRESH_COOKIE, refresh, cookieOptions(30 * 24 * 60 * 60));
}

export async function clearViewerSession() {
  const store = await cookies();
  store.delete(ACCESS_COOKIE);
  store.delete(REFRESH_COOKIE);
}

type SessionTokens = { access: string; refresh: string };
// A page loads several endpoints at once. Share rotation of the same refresh
// token so parallel requests do not blacklist one another's session.
const refreshes = new Map<string, Promise<SessionTokens | null>>();

async function refreshViewerSession(): Promise<string | null> {
  const store = await cookies();
  const refresh = store.get(REFRESH_COOKIE)?.value;
  if (!refresh) return null;
  let operation = refreshes.get(refresh);
  if (!operation) {
    operation = (async () => {
      const response = await fetch(backendUrl("/token/generate-access-token/"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh }),
        cache: "no-store",
      });
      // An outage is not a rejected session: keep the viewer signed in.
      if (response.status >= 500) throw new Error("Session service unavailable.");
      if (!response.ok) return null;
      const tokens = (await response.json()) as { access?: string; refresh?: string };
      return tokens.access ? { access: tokens.access, refresh: tokens.refresh ?? refresh } : null;
    })();
    refreshes.set(refresh, operation);
    // Allow requests already queued with the old cookie to receive the same
    // rotated result; expire this short-lived cache without keeping Node alive.
    const current = operation;
    const expire = () => { if (refreshes.get(refresh) === current) refreshes.delete(refresh); };
    operation.then(tokens => {
      if (!tokens) expire();
      else setTimeout(expire, 5000).unref();
    }, expire);
  }
  const tokens = await operation;
  if (!tokens) {
    await clearViewerSession();
    return null;
  }
  // Each request has a separate cookie store and must set its own response cookies.
  await setViewerSession(tokens.access, tokens.refresh);
  return tokens.access;
}

/** Sends a request with the viewer's token, refreshing it once when it has expired. */
export async function fetchUrlWithViewerSession(url: string, init: RequestInit = {}) {
  const store = await cookies();
  const access = store.get(ACCESS_COOKIE)?.value ?? (await refreshViewerSession());
  if (!access) return Response.json({ detail: "Please sign in to continue." }, { status: 401 });

  const request = (token: string) =>
    fetch(url, {
      ...init,
      headers: {
        ...Object.fromEntries(new Headers(init.headers).entries()),
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    });

  const response = await request(access);
  if (response.status !== 401) return response;
  const refreshed = await refreshViewerSession();
  return refreshed ? request(refreshed) : response;
}

export const fetchWithViewerSession = (path: string, init: RequestInit = {}) =>
  fetchUrlWithViewerSession(backendUrl(path), init);

export async function hasViewerSession() {
  const store = await cookies();
  return store.has(ACCESS_COOKIE) || store.has(REFRESH_COOKIE);
}

export async function getRefreshToken() {
  return (await cookies()).get(REFRESH_COOKIE)?.value ?? null;
}
