import { describe, expect, it } from "vitest";
import { todayInTallinn } from "@/lib/admin/dates";
import { addDays, localDate } from "@/lib/pricing";
import { failingFeeds, priceReminders } from "./rules";

const today = localDate("2027-06-30");
const aged = (days: number) => addDays(today, -days);
const kinds = (...ages: number[]) => priceReminders(ages.map(aged), today).map((r) => r.kind);

describe("price reminders", () => {
  it.each([
    [0, []],
    [149, []],
    [150, ["price_warning"]],
    [180, ["price_warning"]],
    [181, ["price_hidden"]],
    [400, ["price_hidden"]],
  ])("at %i days: %j", (age, expected) => {
    expect(kinds(age)).toEqual(expected);
  });

  it("names the date and the first day it is not shown", () => {
    expect(priceReminders([aged(150)], today)).toEqual([
      { kind: "price_warning", date: aged(150), hiddenOn: addDays(today, 31) },
    ]);
    expect(priceReminders([aged(181)], today)[0].hiddenOn).toBe(today);
  });

  it("takes the oldest price still shown and the one hidden last", () => {
    expect(priceReminders([10, 155, 170, 200, 300].map(aged), today).map(({ kind, date }) => [kind, date])).toEqual([
      ["price_warning", aged(170)],
      ["price_hidden", aged(200)],
    ]);
    expect(priceReminders([], today)).toEqual([]);
  });

  it.each([
    ["spring", "2027-03-27T21:59:00Z", "2027-03-27", "2027-03-27T22:00:00Z"],
    ["autumn", "2027-10-30T20:59:00Z", "2027-10-30", "2027-10-30T21:00:00Z"],
  ])("counts whole Tallinn days over the %s DST weekend", (_, before, day, after) => {
    const date = addDays(localDate(day), -149);
    expect(priceReminders([date], todayInTallinn(new Date(before)))).toEqual([]);
    expect(priceReminders([date], todayInTallinn(new Date(after)))).toHaveLength(1);
  });
});

const now = new Date("2027-06-30T01:00:00.000Z");
const hoursAgo = (hours: number, from = now) => new Date(from.getTime() - hours * 3600_000).toISOString();
const feed = (id: string, success: number | null, created = 1000) => ({
  id,
  lastSuccessAt: success === null ? null : hoursAgo(success),
  createdAt: hoursAgo(created),
});
const failing = (...feeds: ReturnType<typeof feed>[]) => failingFeeds(feeds, now).map((f) => f.id);

describe("failing calendars", () => {
  it("reports a feed not read for over 24 hours", () => {
    expect(failing(feed("a", 25), feed("b", 1))).toEqual(["a"]);
    expect(failing(feed("a", 24))).toEqual([]);
    expect(failing(feed("a", 24.001))).toEqual(["a"]);
  });

  it("counts a never-read feed from its creation", () => {
    expect(failing(feed("old", null, 25), feed("new", null, 2), feed("ok", 1))).toEqual(["old"]);
    expect(failing(feed("a", null, 24))).toEqual([]);
  });

  it("reports nothing when three or more exist and none has been read", () => {
    expect(failing(feed("a", 25), feed("b", 30), feed("c", null))).toEqual([]);
    expect(failing(feed("a", 25), feed("b", 30), feed("c", null), feed("d", 48))).toEqual([]);
    expect(failing(feed("a", 25), feed("b", 30))).toEqual(["a", "b"]);
    expect(failing(feed("a", 25), feed("b", 30), feed("c", 24))).toEqual(["a", "b"]);
  });

  it.each(["2027-03-28T12:00:00Z", "2027-10-31T12:00:00Z"])("counts real hours over the DST change (%s)", (at) => {
    const moment = new Date(at);
    const read = (hours: number) => ({ lastSuccessAt: hoursAgo(hours, moment), createdAt: hoursAgo(99, moment) });
    expect(failingFeeds([read(24)], moment)).toEqual([]);
    expect(failingFeeds([read(24.5)], moment)).toHaveLength(1);
  });
});
