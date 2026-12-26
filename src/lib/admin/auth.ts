import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { verifyAccessJwt, type AccessIdentity } from "@/lib/access";
import { getEnv } from "@/lib/env";

/**
 * Call at the top of every admin page, server action and route: actions can be POSTed directly, so a
 * check in the layout would not protect them.
 *
 * Returns the Access identity, or `null` in local development, which has no Access in front of it.
 * Anyone else gets "not found".
 */
export async function requireAdmin(): Promise<AccessIdentity | null> {
  // Read the headers even in development, so that no admin page is ever prerendered.
  const requestHeaders = await headers();
  const env = getEnv();
  if (String(env.ENVIRONMENT) === "development") return null;

  const identity = await verifyAccessJwt(requestHeaders.get("cf-access-jwt-assertion"), {
    teamDomain: env.ACCESS_TEAM_DOMAIN,
    audience: env.ACCESS_AUD,
  });
  if (!identity) notFound();
  return identity;
}
