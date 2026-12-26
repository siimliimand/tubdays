/**
 * The daily reminders. A row per company, event and user is written before sending and removed if the
 * send fails, so each is emailed once and a later run tries the failed ones again. Logs carry ids,
 * never addresses.
 */
import { and, eq, inArray, isNotNull, isNull, or } from "drizzle-orm";
import { appOrigin } from "@/lib/account/mail";
import { todayInTallinn } from "@/lib/admin/dates";
import { createDb } from "@/lib/db/client";
import {
  accountUser,
  calendarFeed,
  company,
  companyReminder,
  companyUser,
  product,
  productRate,
  publicPrice,
  type REMINDER_KINDS,
} from "@/lib/db/schema";
import { CONTACT_EMAIL } from "@/lib/directory/site";
import { sendEmail } from "@/lib/email";
import { deliveryAddress } from "@/lib/email/recipient";
import type { EmailText } from "@/lib/inquiry/emails";
import { diffDays, isLocalDate, PRICE_STALE_DAYS, type LocalDate } from "@/lib/pricing";
import { calendarEmail, priceEmail, type ReminderRef } from "./emails";
import { failingFeeds, priceReminders } from "./rules";

type ReminderDb = ReturnType<typeof createDb>;

/** One email: what it is about, and the keys that mark its events as told. */
interface Notice {
  kind: (typeof REMINDER_KINDS)[number];
  events: { key: string; label: string }[];
  email(labels: string[], ref: ReminderRef): EmailText;
}

export async function sendReminders({ env, now }: { env: Cloudflare.Env; now: Date }): Promise<void> {
  const db = createDb(env.DB);
  const today = todayInTallinn(now);
  const [recipients, dates, feeds] = await Promise.all([linkedUsers(db), priceDates(db, today), claimedFeeds(db)]);
  const failing = Map.groupBy(failingFeeds(feeds, now), (feed) => feed.companyId);
  const datesOf = Map.groupBy(dates, (row) => row.companyId);
  const origin = appOrigin(env.ENVIRONMENT, null);

  for (const { companyId, slug, name, userId, email } of recipients) {
    const to = deliveryAddress(env, email);
    if (!to) continue;

    const own = (datesOf.get(companyId) ?? []).map((row) => row.date).filter(isLocalDate);
    const notices: Notice[] = priceReminders(own, today).map((reminder) => ({
      kind: reminder.kind,
      events: [{ key: reminder.date, label: "" }],
      email: (_, ref) => priceEmail(reminder, ref),
    }));
    const broken = failing.get(companyId);
    if (broken) {
      notices.push({
        kind: "calendar",
        // The last success is part of the key: a calendar that recovers and fails again is told anew.
        events: broken.map((feed) => ({ key: `${feed.id}:${feed.lastSuccessAt ?? "never"}`, label: feed.label })),
        email: calendarEmail,
      });
    }

    const ref = { companyName: name, dashboardUrl: `${origin}/minu/${encodeURIComponent(slug)}`, contact: CONTACT_EMAIL };
    for (const notice of notices) {
      const events = notice.events.map((event) => ({ ...event, key: `${event.key}:${userId}` }));
      // Written before sending: another run at the same time gets nothing back and leaves it alone.
      const claimed = await db
        .insert(companyReminder)
        .values(events.map(({ key }) => ({ companyId, kind: notice.kind, key, sentAt: now.toISOString() })))
        .onConflictDoNothing()
        .returning({ key: companyReminder.key });
      if (claimed.length === 0) continue;

      const keys = claimed.map((row) => row.key);
      const labels = events.filter((event) => keys.includes(event.key)).map((event) => event.label);
      try {
        await sendEmail({ ...notice.email(labels, ref), to, replyTo: CONTACT_EMAIL, tag: "reminder" });
      } catch (error) {
        console.error(
          `Reminder ${notice.kind} for company ${companyId}, user ${userId} not sent`,
          error instanceof Error ? error.name : typeof error,
        );
        // Without the rows the next run tries again.
        await db
          .delete(companyReminder)
          .where(
            and(
              eq(companyReminder.companyId, companyId),
              eq(companyReminder.kind, notice.kind),
              inArray(companyReminder.key, keys),
            ),
          );
      }
    }
  }
}

const claimedCompany = eq(company.status, "claimed");

/** Linked users of claimed companies who accepted the terms. The statistics switch is not asked. */
function linkedUsers(db: ReminderDb) {
  return db
    .select({
      companyId: company.id,
      slug: company.slug,
      name: company.name,
      userId: accountUser.id,
      email: accountUser.email,
    })
    .from(companyUser)
    .innerJoin(company, eq(company.id, companyUser.companyId))
    .innerJoin(accountUser, eq(accountUser.id, companyUser.userId))
    .where(and(claimedCompany, isNotNull(companyUser.termsVersion)));
}

/**
 * The dates of the prices claimed companies' pages go by: a product's rate if it has one, else its
 * public prices. Withdrawn products don't count, nor company-wide prices once a fresh rate replaces
 * them (`readCompanies`).
 */
async function priceDates(db: ReminderDb, today: LocalDate) {
  const priced = and(claimedCompany, inArray(company.priceStatus, ["public_from", "confirmed"]));
  const [rates, prices] = await Promise.all([
    db
      .select({ companyId: company.id, date: productRate.confirmedAt })
      .from(productRate)
      .innerJoin(product, eq(product.id, productRate.productId))
      .innerJoin(company, eq(company.id, product.companyId))
      .where(and(priced, eq(product.active, true))),
    db
      .select({ companyId: company.id, productId: publicPrice.productId, date: publicPrice.checkedAt })
      .from(publicPrice)
      .innerJoin(company, eq(company.id, publicPrice.companyId))
      .leftJoin(product, eq(product.id, publicPrice.productId))
      .leftJoin(productRate, eq(productRate.productId, publicPrice.productId))
      .where(and(priced, isNull(productRate.productId), or(isNull(publicPrice.productId), eq(product.active, true)))),
  ]);
  const fresh = new Set(
    rates
      .filter(({ date }) => isLocalDate(date) && diffDays(date, today) <= PRICE_STALE_DAYS)
      .map((rate) => rate.companyId),
  );
  return [...rates, ...prices.filter((price) => price.productId !== null || !fresh.has(price.companyId))];
}

function claimedFeeds(db: ReminderDb) {
  return db
    .select({
      id: calendarFeed.id,
      companyId: calendarFeed.companyId,
      label: calendarFeed.label,
      lastSuccessAt: calendarFeed.lastSuccessAt,
      createdAt: calendarFeed.createdAt,
    })
    .from(calendarFeed)
    .innerJoin(company, eq(company.id, calendarFeed.companyId))
    .where(claimedCompany);
}
