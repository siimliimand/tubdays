import { findPublicCompany } from "@/lib/referral/company";
import { countEvent } from "@/lib/referral/count";
import { destinationUrl, isTarget } from "@/lib/referral/destination";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * `GET /go/<slug>?to=website|facebook|instagram|email&from=<path>`: the tracked way off the portal.
 * The destination comes only from the database, never from the URL, so this is not an open redirect.
 * HEAD is answered by this handler too.
 */
export async function GET(request: Request, { params }: { params: Promise<{ company: string }> }) {
  const query = new URL(request.url).searchParams;
  const to = query.get("to");
  if (!isTarget(to)) return notFound();

  const company = await findPublicCompany((await params).company);
  const location = company && destinationUrl(to, company[to]);
  if (!location) return notFound();

  countEvent(request, company.id, to === "email" ? "email_click" : "website_click", query.get("from"));
  return new Response(null, { status: 302, headers: { ...NO_STORE, Location: location } });
}

function notFound() {
  return new Response("Not found", { status: 404, headers: NO_STORE });
}
