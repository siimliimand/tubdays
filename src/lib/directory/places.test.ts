import { describe, expect, it } from "vitest";
import { PLACES } from "@/lib/geo";
import { fixtureCompany } from "./fixtures";
import { companiesServing, placesWithCompanies, resolvePlace } from "./places";

const place = (slug: string) => PLACES.find((p) => p.slug === slug)!;
const tallinn = { lat: 59.4324, lng: 24.744 };
const slugs = (...args: Parameters<typeof companiesServing>) => companiesServing(...args).map((r) => r.company.slug);

describe("companiesServing", () => {
  it("lists a company based elsewhere whose radius covers the town", () => {
    const company = fixtureCompany("a", { base: tallinn, serviceAreas: [{ type: "radius", radiusKm: 30 }] });
    expect(slugs([company], place("keila"))).toEqual(["a"]);
    expect(slugs([company], place("tartu"))).toEqual([]);
  });

  it("lists companies based in the county on the county page only", () => {
    const company = fixtureCompany("a", { base: tallinn });
    expect(slugs([company], place("harju-maakond"))).toEqual(["a"]);
    expect(slugs([company], place("tallinn"))).toEqual([]);
  });

  it("finds the places that have companies", () => {
    const company = fixtureCompany("a", { serviceAreas: [{ type: "county", countyCodes: ["EE-39"] }] });
    expect(placesWithCompanies([company]).map((p) => p.place.slug)).toContain("kardla");
    expect(placesWithCompanies([company]).map((p) => p.place.slug)).not.toContain("tallinn");
  });
});

describe("resolvePlace", () => {
  it("redirects an old slug, finds a current one and rejects the rest", () => {
    expect(resolvePlace("vana", { vana: "tartu" })).toEqual({ redirect: "tartu" });
    expect(resolvePlace("tartu")).toMatchObject({ place: { name: "Tartu" } });
    expect(resolvePlace("constructor")).toBeUndefined();
  });
});
