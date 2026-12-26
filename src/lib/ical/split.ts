/**
 * Cuts a feed into its events and time zones, so that each can be parsed on its own and one
 * malformed event does not fail the feed. Only the properties that are needed are kept, so
 * descriptions, locations and attendees are never parsed.
 */
const EVENT_PROPERTIES = new Set([
  "UID",
  "DTSTART",
  "DTEND",
  "DURATION",
  "RRULE",
  "RDATE",
  "EXDATE",
  "RECURRENCE-ID",
  "STATUS",
  "TRANSP",
  "SUMMARY",
]);

export interface EventBlock {
  lines: string[];
  uid?: string;
}

export interface SplitCalendar {
  events: EventBlock[];
  timezones: string[][];
  /** UIDs (when readable) of events that were never closed. */
  brokenEvents: (string | undefined)[];
}

function unfold(text: string): string[] {
  const lines: string[] = [];
  for (const line of text.replace(/^\uFEFF/, "").split(/\r\n|\n|\r/)) {
    if ((line.startsWith(" ") || line.startsWith("\t")) && lines.length > 0) {
      lines[lines.length - 1] += line.slice(1);
    } else if (line !== "") {
      lines.push(line);
    }
  }
  return lines;
}

/** Null unless the document is a complete VCALENDAR: a cut-off feed would look free. */
export function splitCalendar(text: string): SplitCalendar | null {
  const lines = unfold(text);
  const marker = (line: string) => line.trimEnd().toUpperCase();
  if (lines.length === 0 || marker(lines[0]) !== "BEGIN:VCALENDAR") return null;

  const result: SplitCalendar = { events: [], timezones: [], brokenEvents: [] };
  let event: EventBlock | undefined;
  let zone: string[] | undefined;
  /** Depth of components inside the event, such as VALARM. */
  let nested = 0;
  let closed = false;

  const dropEvent = () => {
    if (event) result.brokenEvents.push(event.uid);
    event = undefined;
  };

  for (const line of lines.slice(1)) {
    const tag = /^(BEGIN|END):/i.test(line) ? marker(line) : undefined;

    if (tag === "BEGIN:VEVENT") {
      dropEvent();
      event = { lines: [] };
      nested = 0;
    } else if (tag === "END:VCALENDAR") {
      closed = true;
      break;
    } else if (event) {
      if (tag === "END:VEVENT") {
        result.events.push(event);
        event = undefined;
      } else if (tag?.startsWith("BEGIN:")) {
        nested++;
      } else if (tag) {
        nested--;
      } else if (nested <= 0) {
        const name = /^([A-Za-z0-9-]+)[;:]/.exec(line)?.[1].toUpperCase();
        if (!name || !EVENT_PROPERTIES.has(name)) continue;
        event.lines.push(line);
        if (name === "UID") event.uid = line.slice(line.indexOf(":") + 1);
      }
    } else if (tag === "BEGIN:VTIMEZONE") {
      zone = [];
    } else if (tag === "END:VTIMEZONE") {
      if (zone) result.timezones.push(zone);
      zone = undefined;
    } else {
      zone?.push(line);
    }
  }

  dropEvent();
  return closed ? result : null;
}
