/** Writes an iCalendar file (RFC 5545). Times are written in UTC, so no time zone is defined. */
import type { Interval } from "../availability/types";

export interface ExportEvent extends Interval {
  uid: string;
  summary: string;
  description?: string;
  /** A request that the company has not answered. */
  tentative?: boolean;
}

const MAX_LINE_OCTETS = 75;

const encoder = new TextEncoder();

const escapeText = (text: string) =>
  text
    .replace(/\\/g, "\\\\")
    .replace(/[;,]/g, "\\$&")
    .replace(/\r\n|\r|\n/g, "\\n")
    // Other control characters are not allowed in a text value.
    .replace(/(?!\t)\p{Cc}/gu, "");

/** Folds a content line at 75 octets without splitting a character. */
function foldLine(line: string): string {
  let folded = "";
  let octets = 0;
  for (const character of line) {
    const size = encoder.encode(character).length;
    if (octets + size > MAX_LINE_OCTETS) {
      folded += "\r\n ";
      // The leading space counts.
      octets = 1;
    }
    folded += character;
    octets += size;
  }
  return folded;
}

/** `20271031T100000Z` */
const utcTime = (ms: number) => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, "");

export function writeCalendar(
  events: readonly ExportEvent[],
  { name, now }: { name: string; now: Date },
): string {
  const stamp = utcTime(now.getTime());
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//tubdays.com//Bookings//ET",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeText(name)}`,
    ...events.flatMap((event) => [
      "BEGIN:VEVENT",
      `UID:${event.uid}`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${utcTime(event.start)}`,
      `DTEND:${utcTime(event.end)}`,
      `SUMMARY:${escapeText(event.summary)}`,
      ...(event.description ? [`DESCRIPTION:${escapeText(event.description)}`] : []),
      `STATUS:${event.tentative ? "TENTATIVE" : "CONFIRMED"}`,
      "END:VEVENT",
    ]),
    "END:VCALENDAR",
  ];
  return lines.map((line) => `${foldLine(line)}\r\n`).join("");
}
