import { NextRequest, NextResponse } from "next/server";

import { publicHeaders } from "@/lib/server/creator-funnel";
import { isSameOriginRequest } from "@/lib/server/request-origin";
import { backendUrl, fetchWithViewerSession, hasViewerSession } from "@/lib/server/viewer-session";

/** How Zuimi is used. Unlike the rest of the viewer API this also works before signing in. */
export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request.headers)) {
    return NextResponse.json({ detail: "Invalid request origin." }, { status: 403 });
  }
  const init = { method: "POST", body: await request.text(), cache: "no-store" as const };
  const path = "/insights/events/";
  try {
    const response = (await hasViewerSession())
      ? await fetchWithViewerSession(path, { ...init, headers: { "Content-Type": "application/json" } })
      : await fetch(backendUrl(path), { ...init, headers: publicHeaders(request) });
    return NextResponse.json(await response.json().catch(() => null), { status: response.status });
  } catch {
    return NextResponse.json(null, { status: 502 });
  }
}
