export class ViewerApiError extends Error {
  constructor(message: string, readonly status: number, readonly code = "") {
    super(message);
    this.name = "ViewerApiError";
  }
}

const FALLBACKS: Record<number, string> = {
  0: "You seem to be offline. Check your connection and try again.",
  401: "Please sign in again to continue.",
  403: "You don't have access to that.",
  404: "We couldn't find that.",
  413: "That file is too large.",
  429: "Too many attempts. Please wait a few minutes and try again.",
};
const fallback = (status: number) => FALLBACKS[status] ?? "Something went wrong. Please try again.";

/** Finds the first human sentence in an error body, whichever shape it has. */
function serverMessage(data: unknown): string {
  if (typeof data === "string") return data;
  if (Array.isArray(data)) return data.map(serverMessage).find(Boolean) ?? "";
  if (!data || typeof data !== "object") return "";
  const fields = data as Record<string, unknown>;
  for (const key of ["message", "detail", "error", "non_field_errors"]) {
    const text = serverMessage(fields[key]);
    if (text) return text;
  }
  return Object.values(fields).map(serverMessage).find(Boolean) ?? "";
}

export const SIGNED_OUT_EVENT = "zuimi:viewer-signed-out";

type Options = { method?: string; body?: unknown; keepalive?: boolean };

async function send<T>(url: string, { method = "GET", body, keepalive }: Options): Promise<T> {
  const isForm = body instanceof FormData;
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      keepalive,
      headers: body === undefined || isForm ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    });
  } catch {
    throw new ViewerApiError(fallback(0), 0);
  }
  const text = await response.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    /* An HTML error page has nothing to show a viewer. */
  }
  if (!response.ok) {
    if (response.status === 401) window.dispatchEvent(new Event(SIGNED_OUT_EVENT));
    const message = response.status >= 500 || response.status === 429 ? "" : serverMessage(data);
    const code = data && typeof data === "object" && "error" in data ? String(data.error) : "";
    throw new ViewerApiError(message && message.length < 300 ? message : fallback(response.status), response.status, code);
  }
  return data as T;
}

/** Calls a backend endpoint, e.g. api("wallet/transfer", { method: "POST", body }). */
export function api<T = unknown>(path: string, options: Options = {}): Promise<T> {
  return send<T>(`/api/viewer/backend/${path}`, options);
}

export const auth = <T = { signed_in?: boolean; requires_2fa?: boolean; challenge_token?: string }>(
  action: string,
  body: Record<string, string> = {},
) => send<T>(`/api/viewer/auth/${action}`, { method: "POST", body });

export const stream = <T = unknown>(path: string, body: Record<string, unknown> = {}, keepalive = false) =>
  send<T>(`/api/viewer/stream/${path}`, { method: "POST", body, keepalive });

export const errorText = (error: unknown) =>
  error instanceof ViewerApiError ? error.message : "Something went wrong. Please try again.";
