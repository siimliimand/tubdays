/** The reminders as plain text. They are service messages about the company's own page. */
import { formatDate, message } from "@/lib/directory/format";
import type { EmailText } from "@/lib/inquiry/emails";
import type { PriceReminder } from "./rules";

/** A line break in a stored name must not add lines to the message. */
const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

export interface ReminderRef {
  companyName: string;
  dashboardUrl: string;
  contact: string;
}

const email = (subject: string, body: string[], { companyName, contact }: ReminderRef): EmailText => ({
  subject,
  text: [
    message("reminder.email.greeting"),
    ...body,
    "--",
    message("reminder.email.footer", { company: oneLine(companyName), contact }),
  ].join("\n\n"),
});

export function priceEmail({ kind, date, hiddenOn }: PriceReminder, ref: ReminderRef): EmailText {
  const values = {
    company: oneLine(ref.companyName),
    checked: formatDate(date),
    hidden: formatDate(hiddenOn),
    url: ref.dashboardUrl,
  };
  const key = kind === "price_warning" ? "warning" : "hidden";
  return email(
    message(`reminder.email.${key}.subject`, values),
    [message(`reminder.email.${key}.text`, values), message(`reminder.email.${key}.action`, values)],
    ref,
  );
}

/** Takes the calendars' labels only: a link is a secret and never goes into an email. */
export function calendarEmail(labels: readonly string[], ref: ReminderRef): EmailText {
  const values = { company: oneLine(ref.companyName), url: ref.dashboardUrl };
  return email(
    message("reminder.email.calendar.subject", values),
    [
      message("reminder.email.calendar.text", values),
      labels.map((label) => `- ${oneLine(label)}`).join("\n"),
      message("reminder.email.calendar.action", values),
    ],
    ref,
  );
}
