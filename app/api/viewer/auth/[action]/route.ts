import { NextRequest, NextResponse } from "next/server";

import { isSameOriginRequest } from "@/lib/server/request-origin";
import {
  backendUrl,
  clearViewerSession,
  fetchWithViewerSession,
  getRefreshToken,
  setViewerSession,
} from "@/lib/server/viewer-session";

/** Only these fields are passed on, whatever the browser sends. */
const ACTIONS: Record<string, { path: string; fields: string[] }> = {
  login: { path: "/login/", fields: ["email", "phone_number", "password"] },
  "verify-login": { path: "/login/verify-2fa/", fields: ["challenge_token", "otp"] },
  register: { path: "/user/register/", fields: ["full_name", "email", "password"] },
  activate: { path: "/user/activate/", fields: ["token"] },
  "resend-activation": { path: "/user/resend-activation/", fields: ["email"] },
  "password-reset": { path: "/user/password-reset/", fields: ["email"] },
  "password-reset-confirm": { path: "/user/password-reset-confirm/", fields: ["token", "new_password"] },
};

type RouteContext = { params: Promise<{ action: string }> };

async function logout() {
  const refresh = await getRefreshToken();
  if (refresh) {
    await fetchWithViewerSession("/login/logout/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh }),
    }).catch(() => undefined);
  }
  await clearViewerSession();
  return NextResponse.json({ ok: true });
}

export async function POST(request: NextRequest, context: RouteContext) {
  if (!isSameOriginRequest(request.headers)) {
    return NextResponse.json({ detail: "Invalid request origin." }, { status: 403 });
  }
  const { action } = await context.params;
  if (action === "logout") return logout();
  if (!Object.hasOwn(ACTIONS, action)) return NextResponse.json({ detail: "Not found." }, { status: 404 });

  const { path, fields } = ACTIONS[action];
  const input = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const payload: Record<string, string> = {};
  for (const field of fields) {
    const value = input?.[field];
    if (typeof value === "string") payload[field] = value;
  }

  let response: Response;
  try {
    response = await fetch(backendUrl(path), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
  } catch {
    return NextResponse.json({ detail: "Zuimi can't be reached right now. Please try again." }, { status: 502 });
  }
  const data = (await response.json().catch(() => null)) as Record<string, unknown> | null;

  // Tokens go into httpOnly cookies and never reach page scripts.
  if (response.ok && typeof data?.access === "string" && typeof data.refresh === "string") {
    await setViewerSession(data.access, data.refresh);
    return NextResponse.json({ signed_in: true });
  }
  return NextResponse.json(data ?? { detail: "Something went wrong. Please try again." }, {
    status: response.status,
  });
}
