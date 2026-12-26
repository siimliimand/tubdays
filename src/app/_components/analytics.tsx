import { getEnv } from "@/lib/env";

/**
 * Cloudflare Web Analytics beacon (cookieless). Rendered only in production
 * and only when CF_WEB_ANALYTICS_TOKEN is set.
 */
export function Analytics() {
  const { ENVIRONMENT, CF_WEB_ANALYTICS_TOKEN } = getEnv() as Partial<Cloudflare.Env>;
  if (ENVIRONMENT !== "production" || !CF_WEB_ANALYTICS_TOKEN) return null;
  return (
    <script
      defer
      src="https://static.cloudflareinsights.com/beacon.min.js"
      data-cf-beacon={JSON.stringify({ token: CF_WEB_ANALYTICS_TOKEN })}
    />
  );
}
