/** The clash email as plain text. A service message about the company's own bookings, without customer data. */
import { addDays, asInstant, toLocal } from "@/lib/availability";
import { formatDate, message } from "@/lib/directory/format";
import type { EmailText } from "@/lib/inquiry/emails";

/** A line break in a stored name must not add lines to the message. */
const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

/** Busy time that overlaps the booking, and the name the company gave that calendar. UTC epoch ms. */
export interface ClashEvent {
  calendar: string;
  start: number;
  end: number;
}

/** When an event is, in Estonian time. The feed keeps no titles, so this is how it is recognised. */
export function eventWhen({ start, end }: ClashEvent): string {
  const from = toLocal(asInstant(start));
  const to = toLocal(asInstant(end));
  // Midnight to midnight is a whole-day event; its last day is the one before the end.
  if (from.time === "00:00" && to.time === "00:00") {
    const last = addDays(to.date, -1);
    const days = last === from.date ? formatDate(from.date) : `${formatDate(from.date)}–${formatDate(last)}`;
    return message("conflict.when.allDay", { days });
  }
  const first = `${formatDate(from.date)} kell ${from.time}`;
  return from.date === to.date ? `${first}–${to.time}` : `${first} – ${formatDate(to.date)} kell ${to.time}`;
}

/** The values of a message that names one event. */
export const eventValues = (event: ClashEvent) => ({ calendar: oneLine(event.calendar), when: eventWhen(event) });

export interface ClashRef {
  events: ClashEvent[];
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
      ref.events.map((event) => message("conflict.email.event", eventValues(event))).join("\n"),
      message("conflict.email.action", values),
      "--",
      message("reminder.email.footer", values),
    ].join("\n\n"),
  };
}
