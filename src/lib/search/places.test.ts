import { describe, expect, it } from "vitest";
import { PLACES } from "@/data/places-ee";
import { formatDays } from "@/lib/directory/format";
import { placesByRegion } from "@/lib/geo/regions";
import { isOfType, parseSearchType } from "./constants";
import { companyUrl, EMPTY_QUERY, parseSearchParams } from "./params";
import { exactPlace, matchPlaces } from "./places";

describe("places", () => {
  it("match by the beginning of the name, without accents or case", () => {
    expect(matchPlaces("VÕR", 4).map((place) => place.label)).toEqual(["Võru"]);
    expect(matchPlaces("vor", 4).map((place) => place.label)).toEqual(["Võru"]);
    expect(matchPlaces("artu", 4)).toEqual([]);
    expect(matchPlaces("", 3)).toHaveLength(3);
  });

  it("are exact only for the whole name, and never a county", () => {
    expect(exactPlace(" otepää ")?.label).toBe("Otepää");
    expect(exactPlace("Otep")).toBeUndefined();
    expect(exactPlace("Tartu maakond")).toBeUndefined();
  });

  it("are all on the home page, each once", () => {
    const slugs = placesByRegion().flatMap(({ places }) => places.map((place) => place.slug));
    expect(slugs.sort()).toEqual(PLACES.map((place) => place.slug).sort());
    expect(placesByRegion()[0].places.map((place) => place.slug)).toContain("lahemaa");
  });
});

describe("product types", () => {
  it("group what visitors see as one kind", () => {
    expect(isOfType("jacuzzi", "electric")).toBe(true);
    expect(isOfType("combo", "mobile_sauna")).toBe(true);
    expect(isOfType("wood_tub", "electric")).toBe(false);
    expect(isOfType("sauna", "sauna")).toBe(true);
    expect(isOfType("combo", "sauna")).toBe(false);
  });

  it("take anything when nothing is asked, and an unknown type never fits a wish", () => {
    expect(isOfType(undefined, undefined)).toBe(true);
    expect(isOfType(undefined, "wood_tub")).toBe(false);
  });

  it("still come from old links", () => {
    expect(parseSearchType("electric_tub")).toBe("electric_tub");
    expect(parseSearchType("toString")).toBeUndefined();
  });
});

describe("companyUrl", () => {
  it("carries the dates, the place and the kind, and nothing about the list", () => {
    const query = parseSearchParams(
      new URLSearchParams("asukoht=Tartu&lat=58.38&lng=26.72&mk=EE-79&tyyp=electric&tarne=1&sort=hind&kuupaev=2027-06-07&kuni=2027-06-08&vaba=1"),
    );
    expect(companyUrl("a", query)).toBe(
      "/rendifirma/a?asukoht=Tartu&lat=58.38&lng=26.72&mk=EE-79&tyyp=electric&kuupaev=2027-06-07&kuni=2027-06-08",
    );
    expect(companyUrl("a", EMPTY_QUERY)).toBe("/rendifirma/a");
  });
});

describe("formatDays", () => {
  it.each([
    ["2027-01-09", undefined, "9. jaan"],
    ["2027-01-09", "2027-01-09", "9. jaan"],
    ["2027-01-23", "2027-01-24", "23.–24. jaan"],
    ["2027-01-30", "2027-02-02", "30. jaan – 2. veebr"],
    ["2027-12-31", "2028-12-31", "31. dets – 31. dets"],
  ])("%s to %s", (from, to, expected) => {
    expect(formatDays(from, to)).toBe(expected);
  });
});
