import { distanceKm } from "./distance";
import { countyOf } from "./places";
import { pointInGeoJSON } from "./polygon";
import type { Coverage, CustomerPoint, ServiceArea, ServiceCompany } from "./types";

/** Floating point slack (1 mm), so that "exactly on the radius" counts as covered. */
const EPSILON_KM = 1e-6;

function areaCovers(area: ServiceArea, point: CustomerPoint, distance: number): boolean {
  switch (area.type) {
    case "radius":
      return distance <= area.radiusKm + EPSILON_KM;
    case "county":
      return area.countyCodes.includes(point.countyCode ?? countyOf(point));
    case "polygon":
      return pointInGeoJSON(point, area.polygon);
  }
}

/** Whether any of the company's areas covers the point, and how far it is from the company's base. */
export function coverage(point: CustomerPoint, company: ServiceCompany): Coverage {
  const distance = distanceKm(company.base, point);
  return {
    covered: company.serviceAreas.some((area) => areaCovers(area, point, distance)),
    distanceKm: distance,
  };
}
