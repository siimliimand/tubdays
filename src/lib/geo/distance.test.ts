import { describe, expect, it } from "vitest";
import { bboxAround, distanceKm, EARTH_RADIUS_KM } from "./distance";
import type { Point } from "./types";

const tallinn = { lat: 59.437, lng: 24.7536 };
const tartu = { lat: 58.378, lng: 26.729 };

describe("distanceKm", () => {
  it("Tallinn to Tartu is 155–170 km", () => {
    const km = distanceKm(tallinn, tartu);
    expect(km).toBeGreaterThan(155);
    expect(km).toBeLessThan(170);
    expect(distanceKm(tartu, tallinn)).toBeCloseTo(km, 9);
  });

  it("is 0 for the same point", () => {
    expect(distanceKm(tallinn, tallinn)).toBe(0);
  });
});

/** The point `km` away from `from` in the given direction. */
function destination(from: Point, bearing: number, km: number): Point {
  const rad = Math.PI / 180;
  const d = km / EARTH_RADIUS_KM;
  const lat1 = from.lat * rad;
  const lat2 = Math.asin(Math.sin(lat1) * Math.cos(d) + Math.cos(lat1) * Math.sin(d) * Math.cos(bearing));
  const dLng = Math.atan2(
    Math.sin(bearing) * Math.sin(d) * Math.cos(lat1),
    Math.cos(d) - Math.sin(lat1) * Math.sin(lat2),
  );
  return { lat: lat2 / rad, lng: from.lng + dLng / rad };
}

/** Small seeded generator, so that a failure can be repeated. */
function random(seed: number) {
  return () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };
}

describe("bboxAround", () => {
  it("contains every point within the radius", () => {
    const next = random(42);
    for (let i = 0; i < 5000; i++) {
      const center = { lat: 57.5 + next() * 2.3, lng: 21.7 + next() * 6.6 };
      const radius = 1 + next() * 300;
      // Every fifth point is exactly on the circle.
      const km = i % 5 === 0 ? radius : next() * radius;
      const point = destination(center, next() * 2 * Math.PI, km);
      const box = bboxAround(center, radius);
      expect(point.lat).toBeGreaterThanOrEqual(box.minLat);
      expect(point.lat).toBeLessThanOrEqual(box.maxLat);
      expect(point.lng).toBeGreaterThanOrEqual(box.minLng);
      expect(point.lng).toBeLessThanOrEqual(box.maxLng);
    }
  });

  it("is not much larger than the circle", () => {
    const box = bboxAround(tartu, 50);
    expect(distanceKm(tartu, { lat: box.maxLat, lng: tartu.lng })).toBeCloseTo(50, 3);
    expect(distanceKm(tartu, { lat: tartu.lat, lng: box.maxLng })).toBeCloseTo(50, 0);
  });

  it("widens to all longitudes at a pole", () => {
    expect(bboxAround({ lat: 89.9, lng: 0 }, 50)).toMatchObject({ maxLat: 90, minLng: -180, maxLng: 180 });
  });
});
