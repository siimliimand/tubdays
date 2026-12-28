import { NextResponse, type NextRequest } from "next/server";
import { getEnv } from "@/lib/env";
import { robotsHeader } from "@/lib/seo/indexing";

/** Runs on every request that reaches the Worker: pages, API routes, tiles and public files. */
export function proxy(request: NextRequest) {
  const response = NextResponse.next();
  const robots = robotsHeader(getEnv().ENVIRONMENT);
  if (robots) response.headers.set("X-Robots-Tag", robots);
  // Only the booking widget may be shown inside another site. Everything else refuses, so that no
  // one can lay the dashboard or the admin under their own buttons.
  if (!request.nextUrl.pathname.startsWith("/vidin/")) {
    response.headers.set("Content-Security-Policy", "frame-ancestors 'none'");
  }
  return response;
}
