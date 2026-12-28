import { describe, expect, it } from "vitest";
import { retentionCutoffs } from "./retention";

describe("retentionCutoffs", () => {
  it("counts a day, 90 days and 12 months back", () => {
    expect(retentionCutoffs(new Date("2027-06-15T01:00:00.000Z"))).toEqual({
      unverifiedCreatedBefore: "2027-06-14T01:00:00.000Z",
      droppedDecidedBefore: "2027-03-17T01:00:00.000Z",
      endedBefore: Date.parse("2026-06-15T01:00:00.000Z"),
    });
  });
});
