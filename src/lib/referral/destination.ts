/** Contact actions that leave the site, so go through `/go/<company>`. Each names a company column. */
export const TARGETS = ["website", "facebook", "instagram", "email"] as const;
export type Target = (typeof TARGETS)[number];

export function isTarget(value: unknown): value is Target {
  return (TARGETS as readonly unknown[]).includes(value);
}

export function goPath(slug: string, to: Target, from: string): string {
  return `/go/${encodeURIComponent(slug)}?to=${to}&from=${encodeURIComponent(from)}`;
}

/** Marks the visit as coming from the portal, keeping the rest of the URL. Null unless `http(s)`. */
export function withUtm(value: string): string | null {
  const url = URL.parse(value);
  if (!url || (url.protocol !== "http:" && url.protocol !== "https:")) return null;
  url.searchParams.set("utm_source", "tubdays.com");
  url.searchParams.set("utm_medium", "referral");
  return url.href;
}

/** Encoded so that a stored value can't add a subject, a body or other recipients. */
export function mailtoUrl(email: string): string | null {
  const match = /^([^\s@?#,]+)@([^\s@?#,]+)$/.exec(email.trim());
  return match && `mailto:${encodeURIComponent(match[1])}@${encodeURIComponent(match[2])}`;
}

/** The `Location` for a stored value, or null when there is nothing safe to redirect to. */
export function destinationUrl(to: Target, value: string | null): string | null {
  if (!value) return null;
  return to === "email" ? mailtoUrl(value) : withUtm(value);
}
