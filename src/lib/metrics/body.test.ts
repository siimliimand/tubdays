import { describe, expect, it } from "vitest";
import { localDate } from "../pricing/dates";
import { increments, metricsBodySchema } from "./body";
import { searchKey } from "./search-key";

const dated = { kind: "search", dated: true, located: true, shown: { free: 2, booked: 1, unknown: 0 } };

describe("metricsBodySchema", () => {
  it.each([
    dated,
    { kind: "search", dated: false, located: true },
    { kind: "search", dated: true, located: false },
    { kind: "click", availability: "booked" },
  ])("accepts %j", (body) => expect(metricsBodySchema.safeParse(body).success).toBe(true));

  it.each([
    null,
    [],
    {},
    { kind: "view" },
    { ...dated, company: "acme" },
    { ...dated, date: "2027-07-01" },
    { ...dated, shown: { free: 1, booked: 0, unknown: 0, place: "Keila" } },
    { ...dated, shown: { free: -1, booked: 0, unknown: 0 } },
    { ...dated, shown: { free: 1.5, booked: 0, unknown: 0 } },
    { ...dated, shown: { free: "1", booked: 0, unknown: 0 } },
    { kind: "search", dated: false, located: false },
    { kind: "search", dated: false, located: true, shown: { free: 1, booked: 0, unknown: 0 } },
    { kind: "click", availability: "busy" },
    { kind: "click", availability: "free", slug: "acme" },
  ])("refuses %j", (body) => expect(metricsBodySchema.safeParse(body).success).toBe(false));

  it("caps shown counts at 200", () => {
    const body = metricsBodySchema.parse({ ...dated, shown: { free: 5000, booked: 201, unknown: 200 } });
    expect(body).toMatchObject({ shown: { free: 200, booked: 200, unknown: 200 } });
  });
});

describe("increments", () => {
  const of = (body: unknown) => increments(metricsBodySchema.parse(body));

  it("counts a search and what it showed, without zeros", () => {
    expect(of(dated)).toEqual([
      { metric: "search", dimension: "dated/located", count: 1 },
      { metric: "result_shown", dimension: "free", count: 2 },
      { metric: "result_shown", dimension: "booked", count: 1 },
    ]);
  });

  it("counts an undated search alone", () => {
    expect(of({ kind: "search", dated: false, located: true })).toEqual([
      { metric: "search", dimension: "undated/located", count: 1 },
    ]);
  });

  it("counts one click", () => {
    expect(of({ kind: "click", availability: "free" })).toEqual([
      { metric: "result_click", dimension: "free", count: 1 },
    ]);
  });
});

describe("searchKey", () => {
  const date = localDate("2027-07-01");
  const point = { lat: 58.38, lng: 26.72 };

  it("is null without a date or a place", () => expect(searchKey({})).toBeNull());

  it("differs by date, last day and place only", () => {
    const keys = [
      searchKey({ date }),
      searchKey({ date, until: localDate("2027-07-02") }),
      searchKey({ point }),
      searchKey({ date, point }),
    ];
    expect(new Set(keys).size).toBe(keys.length);
    expect(searchKey({ date, point, sort: "price" } as never)).toBe(searchKey({ date, point }));
  });
});
