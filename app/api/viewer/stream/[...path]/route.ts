import { NextRequest, NextResponse } from "next/server";

import { isSameOriginRequest } from "@/lib/server/request-origin";
import { streamUrl, viewerAddress } from "@/lib/server/stream-api";
import { fetchUrlWithViewerSession } from "@/lib/server/viewer-session";

type RouteContext = { params: Promise<{ path: string[] }> };

const SESSION = /^[0-9a-fA-F-]{36}$/;
const asSeconds = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;

type UpstreamCall = { path: string; method?: string; payload: object; first?: UpstreamCall };

/** Maps a page request to the streaming service; null when there is no such call. */
function upstreamCall(method: string, path: string[], input: Record<string, unknown>): UpstreamCall | null {
  const [root, session, action] = path;
  if (root !== "sessions") return null;
  if (method === "POST" && path.length === 1) {
    return {
      path: "/v1/playback/sessions",
      payload: {
        movie_id: String(input.movie_id ?? ""),
        device_id: String(input.device_id ?? "").slice(0, 120),
        // Set here, not by the page: the service refuses unwatermarked films for "web".
        platform: "web",
        app_version: "web",
        playback_mode: "online",
      },
    };
  }
  if (path.length !== 3 || !SESSION.test(session)) return null;
  const base = `/v1/playback/sessions/${session}`;
  const position = { position_seconds: asSeconds(input.position_seconds) };
  if (method === "POST" && action === "heartbeat") return { path: `${base}/heartbeat`, payload: position };
  const progress = {
    path: `${base}/progress`,
    method: "PATCH",
    payload: {
      ...position,
      duration_seconds: asSeconds(input.duration_seconds),
      completed: input.completed === true,
    },
  };
  if (method === "POST" && action === "progress") return progress;
  // A closing tab gets one request, so the last position travels with the goodbye.
  if (method === "POST" && action === "end") {
    return { path: `${base}/end`, payload: {}, first: progress.payload.duration_seconds ? progress : undefined };
  }
  return null;
}

export async function POST(request: NextRequest, context: RouteContext) {
  if (!isSameOriginRequest(request.headers)) {
    return NextResponse.json({ detail: "Invalid request origin." }, { status: 403 });
  }
  const { path } = await context.params;
  const input = (await request.json().catch(() => ({}))) as Record<string, unknown> | null;
  const call = upstreamCall(request.method, path, input ?? {});
  if (!call) return NextResponse.json({ detail: "Not found." }, { status: 404 });

  // The viewer's own address and browser are what an investigation needs to see.
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const address = viewerAddress(request.headers);
  if (address) headers["X-Forwarded-For"] = address;
  const userAgent = request.headers.get("user-agent");
  if (userAgent) headers["User-Agent"] = userAgent;

  const send = ({ path: target, method = "POST", payload }: UpstreamCall) =>
    fetchUrlWithViewerSession(streamUrl(target), { method, headers, body: JSON.stringify(payload) });

  let response: Response;
  try {
    if (call.first) await send(call.first);
    response = await send(call);
  } catch {
    return NextResponse.json({ detail: "The streaming service can't be reached right now." }, { status: 502 });
  }
  return new NextResponse(response.body, {
    status: response.status,
    headers: {
      "Content-Type": response.headers.get("content-type") ?? "application/json",
      "Cache-Control": "private, no-store",
    },
  });
}
