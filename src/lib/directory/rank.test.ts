import { describe, expect, it } from "vitest";
import { fixtureCompany } from "./fixtures";
import { completeness, rankCompanies } from "./rank";
import type { DirectoryCompany } from "./types";

const point = { lat: 58.38, lng: 26.72, countyCode: "EE-79" as const };
/** `km` north of the point. */
const at = (km: number) => ({ lat: point.lat + km / 111.2, lng: point.lng });
const slugs = (companies: DirectoryCompany[], from?: typeof point) =>
  rankCompanies(companies, from).map((r) => r.company.slug);

describe("rankCompanies", () => {
  it("puts delivery before distance", () => {
    const near = fixtureCompany("a", { base: at(5) });
    const far = fixtureCompany("b", { base: at(40), serviceAreas: [{ type: "radius", radiusKm: 50 }] });
    const ranked = rankCompanies([near, far], point);
    expect(ranked.map((r) => [r.company.slug, r.covered])).toEqual([
      ["b", true],
      ["a", false],
    ]);
    expect(ranked[0].distanceKm).toBeCloseTo(40, 0);
  });

  it("puts the nearer first, even when the farther is verified", () => {
    const companies = [fixtureCompany("a", { base: at(30), verified: true }), fixtureCompany("b", { base: at(10) })];
    expect(slugs(companies, point)).toEqual(["b", "a"]);
  });

  it("orders by verified, completeness and slug without a location", () => {
    const companies = [
      fixtureCompany("d"),
      fixtureCompany("c"),
      fixtureCompany("b", { description: "Kirjeldus" }),
      fixtureCompany("z", { verified: true }),
    ];
    expect(slugs(companies)).toEqual(["z", "b", "c", "d"]);
    expect(rankCompanies(companies)[0]).not.toHaveProperty("distanceKm");
  });

  it("puts known availability after completeness and before the slug", () => {
    const companies = [
      fixtureCompany("a"),
      fixtureCompany("b", { availabilityKnown: true }),
      fixtureCompany("c", { description: "Kirjeldus" }),
    ];
    expect(slugs(companies)).toEqual(["c", "b", "a"]);
  });

  it("does not depend on the input order", () => {
    const companies = [
      fixtureCompany("a", { base: at(10) }),
      fixtureCompany("b", { base: at(10), verified: true }),
      fixtureCompany("c", { base: at(10) }),
    ];
    const reversed = [...companies].reverse();
    expect(slugs(companies, point)).toEqual(["b", "a", "c"]);
    expect(slugs(reversed, point)).toEqual(["b", "a", "c"]);
    expect(reversed.map((c) => c.slug)).toEqual(["c", "b", "a"]);
  });

  it("counts six things as completeness", () => {
    expect(completeness(fixtureCompany("a"))).toBe(0);
    const full = fixtureCompany("a", {
      description: "x",
      contacts: { website: true, phone: true, email: false, facebook: false, instagram: false },
      prices: [{ amount: 1, source: "https://example.invalid", checkedAt: "2027-01-01" as never }],
      serviceAreas: [{ type: "radius", radiusKm: 1 }],
      products: [{ type: "sauna", name: "Saun" }],
    });
    expect(completeness(full)).toBe(6);
  });
});
