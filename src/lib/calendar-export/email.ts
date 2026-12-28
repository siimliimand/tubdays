/** The clash email as plain text. A service message about the company's own bookings, without customer data. */
import { formatDate, message } from "@/lib/directory/format";
import type { EmailText } from "@/lib/inquiry/emails";

/** A line break in a stored name must not add lines to the message. */
const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

export interface ClashRef {
  companyName: string;
  unitName: string;
  /** `YYYY-MM-DD`, as the booking stores them. */
  startDate: string;
  endDate: string;
  dashboardUrl: string;
  contact: string;
}

export function clashEmail(ref: ClashRef): EmailText {
  const values = {
    company: oneLine(ref.companyName),
    unit: oneLine(ref.unitName),
    from: formatDate(ref.startDate),
    to: formatDate(ref.endDate),
    url: ref.dashboardUrl,
    contact: ref.contact,
  };
  return {
    subject: message("conflict.email.subject", values),
    text: [
      message("reminder.email.greeting"),
      message("conflict.email.text", values),
      message("conflict.email.action", values),
      "--",
      message("reminder.email.footer", values),
    ].join("\n\n"),
  };
}
