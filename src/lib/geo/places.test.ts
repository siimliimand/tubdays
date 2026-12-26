import { describe, expect, it } from "vitest";
import { PLACES, PLACES_SOURCE, SLUG_REDIRECTS } from "@/data/places-ee";
import { countyOf, nearestPlace } from "./places";
import { slugify } from "./slug";
import { COUNTY_CODES } from "./types";

const ofType = (type: string) => PLACES.filter((p) => p.type === type);

describe("slugify", () => {
  it("removes Estonian diacritics", () => {
    expect(["Võru", "Pärnu", "Jõhvi", "Türi", "Lääne-Viru maakond"].map(slugify)).toEqual([
      "voru",
      "parnu",
      "johvi",
      "turi",
      "laane-viru-maakond",
    ]);
    expect(slugify("ÕÄÖÜŠŽ")).toBe("oaousz");
  });

  it("collapses punctuation and spaces", () => {
    expect(slugify("  Põhja -- Tallinn (linn). ")).toBe("pohja-tallinn-linn");
  });
});

describe("places dataset", () => {
  it("has the 15 counties with distinct codes", () => {
    expect(ofType("county")).toHaveLength(15);
    expect(ofType("county").map((p) => p.countyCode).sort()).toEqual([...COUNTY_CODES]);
  });

  it("has the planned towns and holiday areas", () => {
    expect(ofType("town")).toHaveLength(20);
    expect(ofType("area").map((p) => p.slug)).toEqual(
      expect.arrayContaining(["otepaa", "saaremaa", "hiiumaa", "lahemaa", "parnu-rannik"]),
    );
  });

  it("has unique slugs", () => {
    const duplicates = PLACES.filter((p, i) => PLACES.findIndex((q) => q.slug === p.slug) !== i).map(
      (p) => `${PLACES.find((q) => q.slug === p.slug)!.name} / ${p.name}: ${p.slug}`,
    );
    expect(duplicates).toEqual([]);
  });

  it("has slugs made from the names, and redirects that lead somewhere", () => {
    for (const place of PLACES) expect(place.slug).toBe(slugify(place.name));
    for (const [from, to] of Object.entries(SLUG_REDIRECTS)) {
      expect(PLACES.map((p) => p.slug)).toContain(to);
      expect(PLACES.map((p) => p.slug)).not.toContain(from);
    }
  });

  it.each(PLACES)("$name is inside Estonia and in a known county", (place) => {
    expect(place.lat).toBeGreaterThanOrEqual(57.5);
    expect(place.lat).toBeLessThanOrEqual(59.8);
    expect(place.lng).toBeGreaterThanOrEqual(21.7);
    expect(place.lng).toBeLessThanOrEqual(28.3);
    expect(ofType("county").map((p) => p.countyCode)).toContain(place.countyCode);
  });

  it("records its sources", () => {
    expect(PLACES_SOURCE.compiled).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(PLACES_SOURCE.sources.length).toBeGreaterThan(0);
  });
});

describe("nearestPlace", () => {
  const viljandi = PLACES.find((p) => p.slug === "viljandi" && p.type === "town")!;
  const nearby = { lat: viljandi.lat + 0.018, lng: viljandi.lng }; // about 2 km north

  it("finds the nearest town", () => {
    expect(nearestPlace(nearby, "town")?.name).toBe("Viljandi");
  });

  it("is undefined when there is none of that type", () => {
    expect(nearestPlace(nearby, "area", [viljandi])).toBeUndefined();
  });

  it("gives a county for a point without one", () => {
    expect(countyOf(nearby)).toBe("EE-84");
    expect(countyOf({ ...nearby, countyCode: "EE-37" })).toBe("EE-37");
  });
});
