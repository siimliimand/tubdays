/** One invitation to one company: the checks, the outreach log and the email. Server code only. */
import { and, eq, isNull, lte, or } from "drizzle-orm";
import type { AccountDb } from "@/lib/account/db";
import { todayInTallinn } from "@/lib/admin/dates";
import { company, outreach } from "@/lib/db/schema";
import { message } from "@/lib/directory/format";
import { CONTACT_EMAIL } from "@/lib/directory/site";
import { sendEmail } from "@/lib/email";
import { deliveryAddress } from "@/lib/email/recipient";
import type { LocalDate } from "@/lib/pricing";
import { PATHS } from "@/lib/seo";
import { linkKey, outreachSender } from "./config";
import { latestAllowedContact, needsTypeConfirmation, refusalFor, type Refusal } from "./eligibility";
import { invitationEmail, MAX_PERSONAL, type InvitationRef } from "./emails";
import { offPath } from "./links";

/** The company and its outreach row, as one read. */
export async function findTarget(db: AccountDb, companyId: string) {
  const [found] = await db
    .select({ company, outreach })
    .from(company)
    .leftJoin(outreach, eq(outreach.companyId, company.id))
    .where(eq(company.id, companyId));
  if (!found) return null;
  const { id, slug, name, email, type, status } = found.company;
  return {
    id,
    slug,
    name,
    email,
    type,
    status,
    doNotContact: found.outreach?.doNotContact ?? null,
    lastContactAt: found.outreach?.lastContactAt ?? null,
    log: found.outreach,
  };
}

export type OutreachTarget = NonNullable<Awaited<ReturnType<typeof findTarget>>>;

export async function invitationRef(target: OutreachTarget, origin: string, key: string): Promise<InvitationRef> {
  return {
    companyName: target.name,
    pageUrl: `${origin}${PATHS.company(target.slug)}`,
    claimUrl: `${origin}/noua/${encodeURIComponent(target.slug)}`,
    optOutUrl: `${origin}${await offPath(key, { kind: "optOut", companyId: target.id })}`,
    contact: CONTACT_EMAIL,
  };
}

export type SendFailure = Refusal | "missing" | "unconfirmed" | "personal" | "notConfigured" | "noRecipient" | "mail";

export interface Invitation {
  companyId: string;
  /** The part of the text the admin may edit. */
  personal: string;
  confirmedNotSoleTrader: boolean;
}

export async function sendInvitation(
  { env, db, origin, now = new Date() }: { env: Cloudflare.Env; db: AccountDb; origin: string; now?: Date },
  { companyId, personal, confirmedNotSoleTrader }: Invitation,
): Promise<{ ok: true; companyName: string } | { ok: false; reason: SendFailure }> {
  const refuse = (reason: SendFailure) => ({ ok: false as const, reason });
  const today = todayInTallinn(now);

  const target = await findTarget(db, companyId);
  if (!target) return refuse("missing");
  const refusal = refusalFor(target, today);
  if (refusal) return refuse(refusal);
  const unknownType = needsTypeConfirmation(target.type);
  if (unknownType && !confirmedNotSoleTrader) return refuse("unconfirmed");
  if (!personal.trim() || personal.length > MAX_PERSONAL) return refuse("personal");

  const key = linkKey(env);
  const from = outreachSender(env);
  if (!key || !from) return refuse("notConfigured");
  const to = deliveryAddress(env, target.email!);
  if (!to) return refuse("noRecipient");
  const email = invitationEmail(await invitationRef(target, origin, key), personal);

  if (!(await reserve(db, target, today, unknownType))) return refuse("recent");
  try {
    await sendEmail({ ...email, to, from, replyTo: CONTACT_EMAIL, tag: "outreach-invitation" });
  } catch (error) {
    // The provider's message may repeat the address.
    console.error(`Invitation to company ${target.id} not sent`, error instanceof Error ? error.name : typeof error);
    await restore(db, target);
    return refuse("mail");
  }
  return { ok: true, companyName: target.name };
}

/**
 * Logs the email before it is sent, and only if nobody has in the meantime: of two presses of the
 * button one gets `true`.
 */
async function reserve(db: AccountDb, target: OutreachTarget, today: LocalDate, confirmed: boolean): Promise<boolean> {
  const note = confirmed && message("outreach.note.notSoleTrader", { date: today });
  const values = {
    status: "emailed" as const,
    lastContactAt: today,
    channel: "email",
    ...(note && { notes: [target.log?.notes, note].filter(Boolean).join("\n") }),
  };
  const written = await db
    .insert(outreach)
    .values({ companyId: target.id, ...values })
    .onConflictDoUpdate({
      target: outreach.companyId,
      set: values,
      setWhere: and(
        eq(outreach.doNotContact, false),
        or(isNull(outreach.lastContactAt), lte(outreach.lastContactAt, latestAllowedContact(today))),
      ),
    })
    .returning({ companyId: outreach.companyId });
  return written.length > 0;
}

/** Puts the log back after a failed send. `doNotContact` is left as it is now. */
async function restore(db: AccountDb, { id, log }: OutreachTarget): Promise<void> {
  await db
    .update(outreach)
    .set({
      status: log?.status ?? "not_contacted",
      lastContactAt: log?.lastContactAt ?? null,
      channel: log?.channel ?? null,
      notes: log?.notes ?? null,
    })
    .where(eq(outreach.companyId, id));
}
