import { findPublicCompany } from "@/lib/referral/company";
import { countEvent } from "@/lib/referral/count";
import { readFrom } from "@/lib/referral/request";

const NO_STORE = { "Cache-Control": "no-store" };

/** Counts one company page view, sent by `TrackView` because the page itself is cached. */
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const company = await findPublicCompany((await params).slug);
  if (!company) return new Response(null, { status: 404, headers: NO_STORE });

  countEvent(request, company.id, "view", await readFrom(request));
  return new Response(null, { status: 204, headers: NO_STORE });
}
