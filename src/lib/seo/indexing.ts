/**
 * The `X-Robots-Tag` header for a deployment, or null when search engines may index it. Only
 * production may be indexed: staging is public and would compete with it.
 */
export function robotsHeader(environment: string | undefined): string | null {
  return environment === "production" ? null : "noindex, nofollow";
}
