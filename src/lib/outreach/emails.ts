/** The invitation and the monthly statistics email, as plain text. */
import type { Stat } from "@/lib/account/stats";
import { message } from "@/lib/directory/format";
import { t } from "@/lib/i18n";
import type { EmailText } from "@/lib/inquiry/emails";

export const MAX_PERSONAL = 2000;

/** A line break in a stored name must not add lines to a subject. */
const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

export interface InvitationRef {
  companyName: string;
  pageUrl: string;
  claimUrl: string;
  optOutUrl: string;
  contact: string;
}

export const invitationSubject = (companyName: string): string =>
  message("outreach.email.invitation.subject", { company: oneLine(companyName) });

/** What the admin may change before sending. */
export const defaultPersonal = (companyName: string): string =>
  message("outreach.email.invitation.personal", { company: oneLine(companyName) });

/** The fixed part after the personal one: the links, how to leave, who is writing and how to stop. */
export function invitationFooter({ pageUrl, claimUrl, optOutUrl, contact }: InvitationRef): string {
  return [
    [
      message("outreach.email.invitation.page", { url: pageUrl }),
      message("outreach.email.invitation.claim", { url: claimUrl }),
    ].join("\n"),
    message("outreach.email.invitation.removal", { contact }),
    "--",
    message("outreach.email.sender", { contact }),
    message("outreach.email.invitation.optOut", { url: optOutUrl }),
  ].join("\n\n");
}

export function invitationEmail(ref: InvitationRef, personal: string): EmailText {
  return {
    subject: invitationSubject(ref.companyName),
    text: [t("outreach.email.greeting"), personal.trim(), invitationFooter(ref)].join("\n\n"),
  };
}

/** `2027-05` as "mai 2027". */
export const monthName = (month: string): string =>
  new Intl.DateTimeFormat("et-EE", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${month}-01T00:00:00Z`),
  );

export interface StatsRef {
  companyName: string;
  /** `YYYY-MM`. */
  month: string;
  counts: { type: Stat["type"]; count: number }[];
  dashboardUrl: string;
  offUrl: string;
  contact: string;
}

export function statsEmail({ companyName, month, counts, dashboardUrl, offUrl, contact }: StatsRef): EmailText {
  const values = { company: oneLine(companyName), month: monthName(month) };
  return {
    subject: message("outreach.email.stats.subject", values),
    text: [
      t("outreach.email.greeting"),
      message("outreach.email.stats.intro", values),
      counts.map(({ type, count }) => `${t(`admin.referral.${type}`)}: ${count}`).join("\n"),
      message("outreach.email.stats.dashboard", { url: dashboardUrl }),
      "--",
      message("outreach.email.sender", { contact }),
      message("outreach.email.stats.off", { url: offUrl }),
    ].join("\n\n"),
  };
}
