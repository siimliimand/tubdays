/** Made-up company for tests. */
import type { DirectoryCompany } from "./types";

export function fixtureCompany(slug: string, extra: Partial<DirectoryCompany> = {}): DirectoryCompany {
  return {
    slug,
    name: `Testfirma ${slug}`,
    base: { lat: 58.38, lng: 26.72 },
    serviceAreas: [],
    selfPickup: false,
    products: [],
    priceStatus: "none",
    prices: [],
    verified: false,
    availabilityKnown: false,
    socialUrls: [],
    contacts: { website: false, phone: false, email: false, facebook: false, instagram: false },
    ...extra,
  };
}
