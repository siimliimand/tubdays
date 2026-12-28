import { describe, expect, it } from "vitest";
import { localDate } from "@/lib/pricing";
import {
  companyAvailability,
  isAvailabilityKnown,
  mergeBusy,
  rangeInterval,
  stateAvailability,
  type FeedState,
  type UnitState,
} from "./availability";

const now = new Date("2027-03-01T12:00:00Z");
const HOUR = 3_600_000;
const day = (date: string, to = date) => ({ from: localDate(date), to: localDate(to) });
const at = (iso: string) => Date.parse(iso);
const busy = (start: string, end: string) => [{ start: at(start), end: at(end) }];
const feed = (extra: Partial<FeedState> = {}): FeedState => ({
  productType: null,
  lastSuccessAt: "2027-03-01T11:00:00.000Z",
  hasWarnings: false,
  windowFrom: "2027-03-01",
  windowUntil: "2028-02-29",
  busy: [],
  ...extra,
});
/** All of 10 March in Tallinn (UTC+2). */
const taken = busy("2027-03-09T22:00:00Z", "2027-03-10T22:00:00Z");
const ask = (feeds: FeedState[], range = day("2027-03-10")) => companyAvailability(feeds, range, now);

describe("companyAvailability", () => {
  it("is free when one of two tubs is", () => {
    expect(ask([feed({ busy: taken }), feed()])).toBe("free");
  });

  it("is booked when every tub is busy", () => {
    expect(ask([feed({ busy: taken }), feed({ busy: taken })])).toBe("booked");
  });

  it("is unknown without feeds", () => {
    expect(ask([])).toBe("unknown");
  });

  it("trusts a feed for 24 hours", () => {
    const read = (hours: number) => feed({ lastSuccessAt: new Date(now.getTime() - hours * HOUR).toISOString() });
    expect(ask([read(24)])).toBe("free");
    expect(ask([read(25)])).toBe("unknown");
    expect(ask([feed({ lastSuccessAt: null })])).toBe("unknown");
    expect(ask([feed({ busy: taken }), read(25)])).toBe("unknown");
  });

  it("never says free from a feed with warnings, but does say booked", () => {
    expect(ask([feed({ hasWarnings: true })])).toBe("unknown");
    expect(ask([feed({ hasWarnings: true, busy: taken })])).toBe("booked");
  });

  it("is unknown outside the days that were read", () => {
    expect(ask([feed()], day("2028-02-28"))).toBe("free");
    expect(ask([feed()], day("2028-02-29"))).toBe("unknown");
    expect(ask([feed()], day("2027-03-10", "9999-12-31"))).toBe("unknown");
    expect(ask([feed()], day("2027-02-28"))).toBe("unknown");
  });

  it("treats a busy time ending or starting at Tallinn midnight as not on that day", () => {
    const feeds = [feed({ busy: taken })];
    expect(ask(feeds, day("2027-03-11"))).toBe("free");
    expect(ask(feeds, day("2027-03-09"))).toBe("free");
    expect(ask(feeds, day("2027-03-09", "2027-03-10"))).toBe("booked");
  });

  it("needs one tub free on all the days", () => {
    const other = busy("2027-03-10T22:00:00Z", "2027-03-11T22:00:00Z");
    expect(ask([feed({ busy: taken }), feed({ busy: other })], day("2027-03-10", "2027-03-11"))).toBe("booked");
  });

  it("looks at feeds of the type and feeds without one", () => {
    const sauna = feed({ productType: "sauna" });
    const tub = feed({ productType: "wood_tub", busy: taken });
    const range = day("2027-03-10");
    expect(companyAvailability([sauna, tub], range, now, "wood_tub")).toBe("booked");
    expect(companyAvailability([sauna, tub], range, now, "jacuzzi")).toBe("unknown");
    expect(companyAvailability([feed(), tub], range, now, "wood_tub")).toBe("free");
  });
});

describe("rangeInterval", () => {
  const hours = (date: string) => {
    const { start, end } = rangeInterval(day(date));
    return (end - start) / HOUR;
  };

  it("covers the Tallinn day, also when the clocks change", () => {
    expect(rangeInterval(day("2027-03-28")).start).toBe(at("2027-03-27T22:00:00Z"));
    expect(hours("2027-03-28")).toBe(23);
    expect(hours("2027-10-31")).toBe(25);
    expect(hours("2027-03-10")).toBe(24);
  });
});

describe("isAvailabilityKnown", () => {
  it("needs a recent, complete read", () => {
    expect(isAvailabilityKnown([feed()], now)).toBe(true);
    expect(isAvailabilityKnown([feed({ hasWarnings: true })], now)).toBe(false);
    expect(isAvailabilityKnown([feed({ lastSuccessAt: "2027-02-27T11:00:00.000Z" })], now)).toBe(false);
    expect(isAvailabilityKnown([], now)).toBe(false);
  });
});

describe("mergeBusy", () => {
  it("joins overlapping and touching times and drops empty ones", () => {
    const times = [
      { start: 10, end: 20 },
      { start: 1, end: 5 },
      { start: 5, end: 8 },
      { start: 12, end: 14 },
      { start: 30, end: 30 },
    ];
    expect(mergeBusy(times)).toEqual([
      { start: 1, end: 8 },
      { start: 10, end: 20 },
    ]);
    expect(times[0]).toEqual({ start: 10, end: 20 });
  });
});

describe("companies with units", () => {
  const unit = (extra: Partial<UnitState> = {}): UnitState => ({ productType: "wood_tub", feeds: [], taken: [], ...extra });
  const company = (units: UnitState[], bookingOn = true) => ({ feeds: [], units, bookingOn });
  const answer = (units: UnitState[], bookingOn = true) =>
    stateAvailability(company(units, bookingOn), day("2027-03-10"), now);

  it("is booked when the only unit has no calendar and the day is blocked", () => {
    expect(answer([unit({ taken })])).toBe("booked");
  });

  it("is unknown when booking is off and the only unit has no calendar", () => {
    expect(answer([unit()], false)).toBe("unknown");
    expect(answer([unit({ taken })], false)).toBe("unknown");
    expect(answer([unit()])).toBe("free");
  });

  it("is free when one unit is, booked when all are", () => {
    expect(answer([unit({ taken }), unit()])).toBe("free");
    expect(answer([unit({ taken }), unit({ feeds: [feed({ busy: taken })] })])).toBe("booked");
    expect(answer([unit({ taken }), unit()], false)).toBe("unknown");
  });

  it("takes a unit from its calendar and its blocks together", () => {
    expect(answer([unit({ feeds: [feed()], taken })], false)).toBe("booked");
    expect(answer([unit({ feeds: [feed()] })], false)).toBe("free");
    expect(answer([unit({ feeds: [feed(), feed({ busy: taken })] })])).toBe("booked");
  });

  it("is unknown for a unit whose calendar is not trusted", () => {
    const stale = feed({ lastSuccessAt: "2027-02-27T11:00:00.000Z" });
    expect(answer([unit({ feeds: [stale] })])).toBe("unknown");
    expect(answer([unit({ feeds: [feed(), stale] })])).toBe("unknown");
    expect(answer([unit({ feeds: [feed({ hasWarnings: true })] })])).toBe("unknown");
  });

  it("looks at the units of the asked type", () => {
    const units = [unit({ taken }), unit({ productType: "sauna" })];
    const ask = (type: "wood_tub" | "sauna" | "jacuzzi") =>
      stateAvailability(company(units), day("2027-03-10"), now, type);
    expect([ask("wood_tub"), ask("sauna"), ask("jacuzzi")]).toEqual(["booked", "free", "unknown"]);
  });

  it("keeps the feed-per-tub rule without units, whatever booking says", () => {
    expect(stateAvailability({ feeds: [feed()], units: [], bookingOn: true }, day("2027-03-10"), now)).toBe("free");
    expect(stateAvailability({ feeds: [], units: [], bookingOn: true }, day("2027-03-10"), now)).toBe("unknown");
  });
});
