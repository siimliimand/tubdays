import { describe, expect, it } from "vitest";
import { blockedInterval, overlaps, rentalInterval } from "./intervals";
import { toInstant } from "./tz";
import { asInstant, type Product } from "./types";

const HOUR = 3_600_000;

const product: Product = {
  deliveryWindow: { from: "12:00", to: "18:00" },
  pickupWindow: { from: "09:00", to: "12:00" },
  bufferBeforeHours: 0,
  bufferAfterHours: 12,
};

describe("rentalInterval", () => {
  it("runs from the delivery window start to the pick-up window end", () => {
    expect(rentalInterval(product, "2027-06-12", "2027-06-13")).toEqual({
      start: toInstant("2027-06-12", "12:00"),
      end: toInstant("2027-06-13", "12:00"),
    });
  });

  it("is an hour shorter or longer across a clock change", () => {
    const hours = (from: "2027-03-27" | "2027-10-30", to: "2027-03-28" | "2027-10-31") => {
      const { start, end } = rentalInterval(product, from, to);
      return (end - start) / HOUR;
    };
    expect(hours("2027-03-27", "2027-03-28")).toBe(23);
    expect(hours("2027-10-30", "2027-10-31")).toBe(25);
  });

  it("rejects an end that is not after the start", () => {
    expect(() => rentalInterval(product, "2027-06-13", "2027-06-12")).toThrow(RangeError);
    expect(() => rentalInterval(product, "2027-06-12", "2027-06-12")).toThrow(RangeError);
  });
});

describe("blockedInterval", () => {
  it("adds the buffer after the rental", () => {
    expect(blockedInterval(product, "2027-06-12", "2027-06-13")).toEqual({
      start: toInstant("2027-06-12", "12:00"),
      end: toInstant("2027-06-14", "00:00"),
    });
  });

  it("adds the buffer before the rental", () => {
    const blocked = blockedInterval({ ...product, bufferBeforeHours: 3 }, "2027-06-12", "2027-06-13");
    expect(blocked.start).toBe(toInstant("2027-06-12", "09:00"));
  });
});

describe("overlaps", () => {
  const span = (start: number, end: number) => ({ start: asInstant(start), end: asInstant(end) });

  it.each([
    ["identical", span(10, 20), true],
    ["contained", span(12, 18), true],
    ["containing", span(0, 30), true],
    ["over the start", span(5, 11), true],
    ["over the end", span(19, 25), true],
    ["touching before", span(0, 10), false],
    ["touching after", span(20, 30), false],
    ["apart", span(40, 50), false],
  ])("%s", (_name, other, expected) => {
    expect(overlaps(span(10, 20), other)).toBe(expected);
    expect(overlaps(other, span(10, 20))).toBe(expected);
  });
});
