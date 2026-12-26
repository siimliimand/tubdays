import { findPublicCompany } from "@/lib/referral/company";
import { countEvent } from "@/lib/referral/count";
import { readFrom } from "@/lib/referral/request";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * The only way to get a phone number, so that none reaches cached HTML and every reveal is counted.
 * Only POST is exported: the framework answers 405 to GET.
 */
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const company = await findPublicCompany((await params).slug);
  if (!company?.phone) return Response.json({ error: "not_found" }, { status: 404, headers: NO_STORE });

  countEvent(request, company.id, "phone_reveal", await readFrom(request));
  return Response.json({ phone: company.phone }, { headers: NO_STORE });
}
