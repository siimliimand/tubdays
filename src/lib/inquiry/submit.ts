/**
 * One submission of the inquiry form: checks, store, send. Server code only.
 *
 * Logs carry the inquiry id and the kind of error, never anything the customer wrote: database and
 * email errors quote their parameters, so their messages are not logged.
 */
import { eq } from "drizzle-orm";
import { createDb, type Db } from "@/lib/db/client";
import { recordReferralEvent } from "@/lib/db/referral";
import { inquiry, INQUIRY_STATUSES } from "@/lib/db/schema";
import { CONTACT_EMAIL, SITE } from "@/lib/directory/site";
import { estonianDate } from "@/lib/directory/today";
import { sendEmail } from "@/lib/email";
import { deliveryAddress } from "@/lib/email/recipient";
import { getBinding, getEnv } from "@/lib/env";
import { t } from "@/lib/i18n";
import { canonicalUrl, PATHS } from "@/lib/seo";
import { verifyTurnstile } from "@/lib/turnstile";
import { findInquiryCompany, type InquiryCompany } from "./company";
import { companyEmail, confirmationEmail } from "./emails";
import type { Inquiry, InquiryState } from "./types";
import { parseInquiry } from "./validate";

export async function submitInquiry(form: FormData, ip: string | null, now = new Date()): Promise<InquiryState> {
  const parsed = parseInquiry(form, estonianDate(now));
  if (!parsed.ok) return { errors: parsed.errors };

  // The IP address is only the limiter's key and part of the robot check; it is not stored or logged.
  const { success } = await getBinding("INQUIRY_RATE_LIMIT").limit({ key: ip ?? "unknown" });
  if (!success) return { error: t("inquiry.error.rateLimit") };
  const token = form.get("cf-turnstile-response");
  if (!(await verifyTurnstile(typeof token === "string" ? token : null, ip))) {
    return { error: t("inquiry.error.robot") };
  }

  const db = createDb(getBinding("DB"));
  const slug = String(form.get("slug") ?? "");
  const company = await findInquiryCompany(db, slug);
  if (!company) return { error: t("inquiry.error.unavailable") };

  const id = crypto.randomUUID();
  try {
    await db.insert(inquiry).values({ ...parsed.value, id, companyId: company.id, createdAt: now.toISOString() });
  } catch (error) {
    log(id, "not stored", error);
    return { error: t("inquiry.error.failed") };
  }
  return { result: await deliver(db, id, slug, company, parsed.value, now) };
}

async function deliver(
  db: Db,
  id: string,
  slug: string,
  company: InquiryCompany,
  value: Inquiry,
  now: Date,
): Promise<NonNullable<InquiryState["result"]>> {
  const env = getEnv();
  const to = deliveryAddress(env, company.email);
  if (!to) {
    await setStatus(db, id, "suppressed");
    return "suppressed";
  }

  const page = PATHS.company(slug);
  const ref = { companyName: company.name, companyUrl: canonicalUrl(page, SITE.baseUrl) };
  try {
    await sendEmail({ ...companyEmail(value, ref, CONTACT_EMAIL), to, replyTo: value.email, tag: "inquiry" });
  } catch (error) {
    log(id, "not sent to the company", error);
    await setStatus(db, id, "failed");
    return "failed";
  }
  await setStatus(db, id, "sent");

  // The company has the inquiry now, so nothing below may tell the customer otherwise.
  try {
    await recordReferralEvent(db, { companyId: company.id, type: "inquiry", page }, now);
  } catch (error) {
    log(id, "not counted", error);
  }
  try {
    const customer = deliveryAddress(env, value.email);
    if (customer) await sendEmail({ ...confirmationEmail(value, ref), to: customer, tag: "inquiry-confirmation" });
  } catch (error) {
    log(id, "not confirmed to the customer", error);
  }
  return "sent";
}

async function setStatus(db: Db, id: string, status: (typeof INQUIRY_STATUSES)[number]) {
  try {
    await db.update(inquiry).set({ status }).where(eq(inquiry.id, id));
  } catch (error) {
    log(id, `not marked "${status}"`, error);
  }
}

function log(id: string, what: string, error: unknown) {
  const cause = error instanceof Error ? (error.cause as { code?: unknown } | undefined) : undefined;
  console.error(
    `Inquiry ${id} ${what}`,
    error instanceof Error ? error.name : typeof error,
    typeof cause?.code === "string" ? cause.code : "",
  );
}
