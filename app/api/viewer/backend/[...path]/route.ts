import { NextRequest, NextResponse } from "next/server";

import { isSameOriginRequest } from "@/lib/server/request-origin";
import { isViewerRoute } from "@/lib/server/viewer-routes";
import { clearViewerSession, fetchWithViewerSession } from "@/lib/server/viewer-session";

type RouteContext = { params: Promise<{ path: string[] }> };

async function proxy(request: NextRequest, context: RouteContext) {
  const { path } = await context.params;
  if (!isViewerRoute(request.method, path)) {
    return NextResponse.json({ detail: "Not found." }, { status: 404 });
  }
  if (request.method !== "GET" && !isSameOriginRequest(request.headers)) {
    return NextResponse.json({ detail: "Invalid request origin." }, { status: 403 });
  }

  const contentType = request.headers.get("content-type");
  let response: Response;
  try {
    response = await fetchWithViewerSession(
      `/${path.map(encodeURIComponent).join("/")}/${request.nextUrl.search}`,
      {
        method: request.method,
        headers: contentType ? { "Content-Type": contentType } : undefined,
        body: request.method === "GET" ? undefined : await request.arrayBuffer(),
      },
    );
  } catch {
    return NextResponse.json({ detail: "Zuimi can't be reached right now. Please try again." }, { status: 502 });
  }
  if (response.status === 401) await clearViewerSession();

  return new NextResponse(response.status === 204 ? null : response.body, {
    status: response.status,
    headers: {
      "Content-Type": response.headers.get("content-type") ?? "application/json",
      "Cache-Control": "private, no-store",
    },
  });
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
