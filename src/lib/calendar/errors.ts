import { message } from "@/lib/directory/format";

/** What to tell a company or the admin about a failed read. */
export function errorText(code: string): string {
  switch (code) {
    case "NOT_ICAL":
      return message("calendar.read.notCalendar");
    case "INVALID_URL":
      return message("calendar.error.url");
    case "TIMEOUT":
    case "NETWORK":
      return message("calendar.read.unreachable");
    case "TOO_LARGE":
      return message("calendar.read.tooLarge");
    case "UNREADABLE":
      return message("calendar.read.unreadable");
    default:
      return message("calendar.read.status", { status: code.replace("HTTP_", "") });
  }
}
