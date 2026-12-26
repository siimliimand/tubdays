import { describe, expect, it } from "vitest";
import { coverage } from "./coverage";
import { distanceKm } from "./distance";
import { pointInGeoJSON } from "./polygon";
import type { GeoJSONArea, Ring, ServiceArea } from "./types";

const base = { lat: 58.38, lng: 26.72 };
const square = (lng: number, lat: number, size: number): Ring => [
  [lng, lat],
  [lng + size, lat],
  [lng + size, lat + size],
  [lng, lat + size],
  [lng, lat],
];
const holed: GeoJSONArea = { type: "Polygon", coordinates: [square(26, 58, 1), square(26.4, 58.4, 0.2)] };
const company = (...serviceAreas: ServiceArea[]) => ({ base, serviceAreas });

describe("pointInGeoJSON", () => {
  it("handles outlines and holes", () => {
    expect(pointInGeoJSON({ lat: 58.2, lng: 26.2 }, holed)).toBe(true);
    expect(pointInGeoJSON({ lat: 58.5, lng: 26.5 }, holed)).toBe(false);
    expect(pointInGeoJSON({ lat: 57.9, lng: 26.2 }, holed)).toBe(false);
  });

  it("checks every part of a MultiPolygon", () => {
    const multi: GeoJSONArea = { type: "MultiPolygon", coordinates: [[square(22, 58, 1)], [square(26, 58, 1)]] };
    expect(pointInGeoJSON({ lat: 58.5, lng: 22.5 }, multi)).toBe(true);
    expect(pointInGeoJSON({ lat: 58.5, lng: 26.5 }, multi)).toBe(true);
    expect(pointInGeoJSON({ lat: 58.5, lng: 24.5 }, multi)).toBe(false);
  });
});

describe("coverage", () => {
  const point = { lat: 58.8, lng: 26.72 };
  const km = distanceKm(base, point);

  it("returns the distance from the base", () => {
    expect(coverage(point, company()).distanceKm).toBe(km);
    expect(coverage(point, company()).covered).toBe(false);
  });

  it("covers a point exactly on the radius and nothing beyond", () => {
    const fiftyKm = { lat: base.lat + (50 / 6371.0088) * (180 / Math.PI), lng: base.lng };
    expect(coverage(fiftyKm, company({ type: "radius", radiusKm: 50 })).covered).toBe(true);
    expect(coverage(point, company({ type: "radius", radiusKm: km - 0.001 })).covered).toBe(false);
  });

  it("uses the given county code before guessing", () => {
    const tartuOnly = company({ type: "county", countyCodes: ["EE-79"] });
    expect(coverage(base, tartuOnly).covered).toBe(true);
    expect(coverage({ ...base, countyCode: "EE-37" }, tartuOnly).covered).toBe(false);
  });

  it("excludes polygon holes", () => {
    const polygon = company({ type: "polygon", polygon: holed });
    expect(coverage({ lat: 58.2, lng: 26.2 }, polygon).covered).toBe(true);
    expect(coverage({ lat: 58.5, lng: 26.5 }, polygon).covered).toBe(false);
  });

  it("is covered if any of several areas covers the point", () => {
    const kuressaare = { lat: 58.252947, lng: 22.484956 };
    const result = coverage(
      kuressaare,
      company({ type: "radius", radiusKm: 30 }, { type: "county", countyCodes: ["EE-74"] }),
    );
    expect(result.distanceKm).toBeGreaterThan(150);
    expect(result.covered).toBe(true);
  });
});
