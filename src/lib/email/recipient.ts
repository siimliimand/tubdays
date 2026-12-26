/**
 * Where mail meant for `address` may really go: the address itself in production, elsewhere the
 * `EMAIL_TEST_RECIPIENT` secret, and without one nowhere (`null`, do not send). Use it for every
 * email to a company or customer, so that staging never writes to real people.
 */
export function deliveryAddress(env: Cloudflare.Env, address: string): string | null {
  if (env.ENVIRONMENT === "production") return address;
  return (env as { EMAIL_TEST_RECIPIENT?: string }).EMAIL_TEST_RECIPIENT?.trim() || null;
}
