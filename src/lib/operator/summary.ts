/**
 * What the operator's daily email says (spec operator-summary). Pure: `job.ts` reads the facts.
 * It takes counts, ages and job names only, so no personal data can get into the message.
 */
import { todayInTallinn } from "@/lib/admin/dates";
import { message } from "@/lib/directory/format";
import { t } from "@/lib/i18n";
import type { EmailText } from "@/lib/inquiry/emails";
import { addDays, diffDays, type LocalDate } from "@/lib/pricing";

/** An expected job without a run for longer than this has stopped. */
export const MISSED_AFTER_MS = 26 * 3600 * 1000;

/** One job on one Tallinn day. */
export interface JobRecord {
  name: string;
  /** `YYYY-MM-DD` in Europe/Tallinn. */
  day: string;
  failures: number;
  lastError: string | null;
  lastRunAt: string;
}

export interface Facts {
  records: readonly JobRecord[];
  /** The names of the jobs that must have run. */
  expected: readonly string[];
  /** When each pending removal request and manual claim was made. */
  removals: readonly string[];
  manualClaims: readonly string[];
  /** Inquiries of the last 24 hours that failed to send. */
  unsentInquiries: number;
  /** Calendar feeds not read for over 24 hours. */
  silentFeeds: number;
}

/** The counts of the Monday email. */
export interface WeekCounts {
  inquiries: number;
  claims: number;
  pricesDue: number;
  pricesHidden: number;
}

export type Attention =
  | { kind: "jobFailed"; job: string; failures: number; error: string }
  | { kind: "jobMissed"; job: string }
  | { kind: "removals" | "manualClaims"; count: number; oldestDays: number }
  | { kind: "inquiries" | "feeds"; count: number };

/** Failures of yesterday and today in Tallinn, one item per job. */
function failedJobs(records: readonly JobRecord[], now: Date): Attention[] {
  const since = addDays(todayInTallinn(now), -1);
  const failed = records
    .filter((record) => record.failures > 0 && record.day >= since)
    .sort((a, b) => a.day.localeCompare(b.day));
  const jobs = new Map<string, { failures: number; error: string }>();
  for (const { name, failures, lastError } of failed) {
    // In the order of the days, so the error kept is the latest one.
    jobs.set(name, { failures: (jobs.get(name)?.failures ?? 0) + failures, error: lastError ?? "Error" });
  }
  return [...jobs].map(([job, value]) => ({ kind: "jobFailed", job, ...value }));
}

function missedJobs({ records, expected }: Facts, now: Date): Attention[] {
  const ranRecently = (job: string) =>
    records.some((record) => record.name === job && now.getTime() - Date.parse(record.lastRunAt) <= MISSED_AFTER_MS);
  return expected.filter((job) => !ranRecently(job)).map((job) => ({ kind: "jobMissed", job }));
}

/** Age in calendar days in Tallinn, as the admin page dates the requests. */
function waiting(kind: "removals" | "manualClaims", createdAt: readonly string[], now: Date): Attention[] {
  if (createdAt.length === 0) return [];
  const today = todayInTallinn(now);
  const ages = createdAt.map((at) => diffDays(todayInTallinn(new Date(at)) as LocalDate, today));
  return [{ kind, count: createdAt.length, oldestDays: Math.max(...ages) }];
}

const counted = (kind: "inquiries" | "feeds", count: number): Attention[] => (count > 0 ? [{ kind, count }] : []);

export function attentionItems(facts: Facts, now: Date): Attention[] {
  return [
    ...failedJobs(facts.records, now),
    ...missedJobs(facts, now),
    ...waiting("removals", facts.removals, now),
    ...waiting("manualClaims", facts.manualClaims, now),
    ...counted("inquiries", facts.unsentInquiries),
    ...counted("feeds", facts.silentFeeds),
  ];
}

export const isMonday = (now: Date): boolean => new Date(`${todayInTallinn(now)}T00:00:00Z`).getUTCDay() === 1;

const ADMIN_PATHS = {
  removals: "/admin/claims",
  manualClaims: "/admin/claims",
  inquiries: "/admin/inquiries",
  feeds: "/admin/calendars",
} as const;

function line(item: Attention, origin: string): string {
  switch (item.kind) {
    case "jobFailed":
      return message("summary.job.failed", { job: item.job, count: item.failures, error: item.error });
    case "jobMissed":
      return message("summary.job.missed", { job: item.job });
    case "removals":
    case "manualClaims":
      return `${message(`summary.${item.kind}`, { count: item.count, days: item.oldestDays })}\n${origin}${ADMIN_PATHS[item.kind]}`;
    case "inquiries":
    case "feeds":
      return `${message(`summary.${item.kind}`, { count: item.count })}\n${origin}${ADMIN_PATHS[item.kind]}`;
  }
}

/** `null` when there is nothing to send. `week` is given on Mondays, and then the email always goes. */
export function summaryEmail(items: readonly Attention[], week: WeekCounts | null, origin: string): EmailText | null {
  if (items.length === 0 && !week) return null;
  const parts = items.length
    ? [t("summary.attention"), ...items.map((item) => line(item, origin))]
    : [t("summary.ok")];
  if (week) {
    parts.push(
      [
        t("summary.week.heading"),
        message("summary.week.inquiries", { count: week.inquiries }),
        message("summary.week.claims", { count: week.claims }),
        message("summary.week.pricesDue", { count: week.pricesDue }),
        message("summary.week.pricesHidden", { count: week.pricesHidden }),
        `${origin}/admin/reports`,
      ].join("\n"),
    );
  }
  return {
    subject: items.length ? message("summary.subject.attention", { count: items.length }) : t("summary.subject.ok"),
    text: parts.join("\n\n"),
  };
}
