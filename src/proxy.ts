import { NextResponse } from "next/server";
import { getEnv } from "@/lib/env";
import { robotsHeader } from "@/lib/seo/indexing";

/** Runs on every request that reaches the Worker: pages, API routes, tiles and public files. */
export function proxy() {
  const response = NextResponse.next();
  const robots = robotsHeader(getEnv().ENVIRONMENT);
  if (robots) response.headers.set("X-Robots-Tag", robots);
  return response;
}
