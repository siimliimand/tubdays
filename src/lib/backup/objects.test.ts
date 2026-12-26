import { describe, expect, it } from "vitest";
import { backupKey, expiredKeys } from "./objects";

const DAY = 24 * 60 * 60 * 1000;
const now = new Date("2027-06-01T01:00:00Z");
const daysAgo = (days: number) => backupKey("production", new Date(now.getTime() - days * DAY));

it("names a backup by environment and UTC time", () => {
  expect(backupKey("staging", new Date("2027-03-28T01:00:00Z"))).toBe("d1/staging/2027-03-28T01-00-00Z.sql.gz");
});

describe("expiredKeys", () => {
  it("removes what is older than 90 days", () => {
    const keys = Array.from({ length: 100 }, (_, i) => daysAgo(i));
    expect(expiredKeys(keys, now)).toEqual(keys.slice(91));
  });

  it("keeps the newest 7 after a long outage", () => {
    const keys = Array.from({ length: 10 }, (_, i) => daysAgo(200 + i));
    expect(expiredKeys([...keys].reverse(), now)).toEqual(keys.slice(7));
  });

  it("leaves objects with other names alone", () => {
    const keys = Array.from({ length: 8 }, (_, i) => daysAgo(200 + i));
    expect(expiredKeys(["d1/production/keep-me.sql", ...keys], now)).toEqual([keys[7]]);
  });
});
