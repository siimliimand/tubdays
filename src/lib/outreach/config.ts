/** The outreach settings of an environment. */

/** The secret that signs the opt-out links, or `null` when it is not set: then nothing is sent. */
export function linkKey(env: Cloudflare.Env): string | null {
  return (env as { LINK_KEY?: string }).LINK_KEY?.trim() || null;
}

/** The sender of invitations and statistics, on a subdomain of its own. */
export function outreachSender(env: Cloudflare.Env): string | null {
  return (env as { OUTREACH_FROM?: string }).OUTREACH_FROM?.trim() || null;
}
