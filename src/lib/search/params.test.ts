import { describe, expect, it } from "vitest";
import { localDate } from "@/lib/pricing";
import { EMPTY_QUERY, locationFromSuggestion, parseSearchParams, searchUrl, type SearchQuery } from "./params";

const TARTU = { lat: 58.38, lng: 26.722, countyCode: "EE-79" as const };

const parse = (query: string) => parseSearchParams(new URLSearchParams(query));

describe("parseSearchParams", () => {
  it("reads every parameter", () => {
    expect(parse("asukoht=Tartu&lat=58.38&lng=26.722&mk=EE-79&tyyp=sauna&tarne=1&ise=1&sort=hind")).toEqual({
      label: "Tartu",
      point: TARTU,
      type: "sauna",
      delivers: true,
      selfPickup: true,
      sort: "price",
      onlyFree: false,
    });
  });

  it("gives the empty search for an empty URL", () => {
    expect(parse("")).toEqual(EMPTY_QUERY);
  });

  it("accepts the object a page gets, taking the first of repeated values", () => {
    const query = parseSearchParams({ lat: ["58.38", "0"], lng: "26.722", tyyp: ["sauna", "combo"], ise: undefined });
    expect(query).toMatchObject({ point: TARTU, type: "sauna", selfPickup: false });
  });

  it("rounds coordinates to 3 decimals", () => {
    expect(parse("lat=58.3801234&lng=26.7219876").point).toMatchObject({ lat: 58.38, lng: 26.722 });
  });

  it.each([
    "lat=58.38",
    "lng=26.72",
    "lat=abc&lng=26.72",
    "lat=&lng=",
    "lat=Infinity&lng=26.72",
    "lat=60.17&lng=24.94", // Helsinki
    "lat=56.95&lng=24.1", // Riga
    "lat=59.3&lng=30.3", // St Petersburg
    "lat=26.72&lng=58.38", // swapped
  ])("ignores a location that is missing, not a number or outside Estonia: %s", (location) => {
    const query = parse(`asukoht=Kodu&mk=EE-79&tarne=1&sort=kaugus&${location}`);
    expect(query).toEqual(EMPTY_QUERY);
  });

  it("accepts the edges of the country", () => {
    for (const edge of ["lat=59.376&lng=28.196", "lat=57.6&lng=27.3", "lat=58.4&lng=21.83", "lat=59.67&lng=25.7"]) {
      expect(parse(edge).point).toBeDefined();
    }
  });

  it("ignores unknown values", () => {
    expect(parse("lat=58.38&lng=26.722&mk=EE-99&tyyp=castle&tarne=yes&ise=true&sort=random")).toEqual({
      ...EMPTY_QUERY,
      point: TARTU, // the county is guessed from the point
    });
  });

  it("caps the label length", () => {
    expect(parse(`lat=58.38&lng=26.72&asukoht=${"a".repeat(500)}`).label).toHaveLength(80);
  });
});

describe("searchUrl", () => {
  it("is the bare path for the empty search", () => {
    expect(searchUrl(EMPTY_QUERY)).toBe("/otsi");
  });

  it("round-trips through parseSearchParams", () => {
    const query: SearchQuery = {
      label: "Põlva linn",
      point: { lat: 58.06, lng: 27.069, countyCode: "EE-64" },
      type: "wood_tub",
      delivers: true,
      selfPickup: true,
      sort: "distance",
      onlyFree: false,
    };
    expect(parseSearchParams(new URL(searchUrl(query), "https://x.test").searchParams)).toEqual(query);
  });

  it("rounds coordinates and drops what needs a location when there is none", () => {
    expect(searchUrl({ ...EMPTY_QUERY, point: { lat: 58.3801234, lng: 26.7219876 } })).toBe("/otsi?lat=58.38&lng=26.722");
    expect(searchUrl({ ...EMPTY_QUERY, label: "Kodu", delivers: true, sort: "distance" })).toBe("/otsi");
  });
});

describe("locationFromSuggestion", () => {
  const suggestion = { label: "Rüütli tn 1, Tartu linn", lat: 58.3805236, lng: 26.7219512, countyCode: "EE-79" as const };

  it("puts the settlement and rounded coordinates in the URL, not the street", () => {
    const location = locationFromSuggestion({ ...suggestion, settlement: "Tartu linn" });
    expect(location).toEqual({ label: "Tartu linn", point: { lat: 58.381, lng: 26.722, countyCode: "EE-79" } });
    expect(decodeURIComponent(searchUrl({ ...EMPTY_QUERY, ...location }))).not.toContain("Rüütli");
  });

  it("uses the county name, or nothing, when there is no settlement", () => {
    expect(locationFromSuggestion({ ...suggestion, settlement: "" }).label).toBe("Tartu maakond");
    expect(locationFromSuggestion({ ...suggestion, settlement: "", countyCode: undefined }).label).toBeUndefined();
  });
});

describe("dates", () => {
  const today = localDate("2027-03-10");
  const dates = (query: string) => {
    const { date, until, onlyFree } = parseSearchParams(new URLSearchParams(query), today);
    return { date, until, onlyFree };
  };
  const none = { date: undefined, until: undefined, onlyFree: false };

  it("reads the first and last day and the filter", () => {
    expect(dates("kuupaev=2027-03-10&kuni=2027-03-12&vaba=1")).toEqual({
      date: "2027-03-10",
      until: "2027-03-12",
      onlyFree: true,
    });
  });

  it.each(["kuupaev=2027-03-09", "kuupaev=2027-02-30", "kuupaev=homme", "kuni=2027-03-12&vaba=1"])(
    "ignores a past date, a bad one and what needs a date: %s",
    (query) => expect(dates(query)).toEqual(none),
  );

  it("drops a last day that is not after the first", () => {
    expect(dates("kuupaev=2027-03-12&kuni=2027-03-11").until).toBeUndefined();
    expect(dates("kuupaev=2027-03-12&kuni=2027-03-12").until).toBeUndefined();
  });

  it("keeps the dates in the URL", () => {
    const url = "/otsi?kuupaev=2027-03-10&kuni=2027-03-12&vaba=1";
    expect(searchUrl(parseSearchParams(new URL(url, "https://x.invalid").searchParams, today))).toBe(url);
  });
});
