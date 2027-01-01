import { NextRequest, NextResponse } from "next/server";

/** The viewer site is for members: without a session only these pages open. */
const PUBLIC_PAGES = /^\/test\/(welcome|sign-in|sign-up|forgot-password|privacy-policy)\/?$/;

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const signedIn = request.cookies.has("zuimi_viewer_refresh") || request.cookies.has("zuimi_viewer_access");
  if (signedIn || PUBLIC_PAGES.test(pathname)) return NextResponse.next();

  const target = request.nextUrl.clone();
  target.pathname = "/test/welcome";
  target.search = "";
  if (pathname !== "/test") target.searchParams.set("next", `${pathname}${search}`);
  return NextResponse.redirect(target);
}

export const config = { matcher: ["/test", "/test/:path*"] };
