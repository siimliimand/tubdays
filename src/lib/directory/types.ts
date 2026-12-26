/** Contract of the company directory; see the add-directory-pages design. */
import type { ProductType } from "@/lib/db/validation";
import type { ServiceArea } from "@/lib/geo";
import type { LocalDate, PriceStatus } from "@/lib/pricing";

export const DIRECTORY_CACHE_TAG = "directory";

/** `amount` is in cents. */
export interface DirectoryPrice {
  productType?: ProductType;
  amount: number;
  source: string;
  checkedAt: LocalDate;
}

export interface DirectoryCompany {
  slug: string;
  name: string;
  description?: string;
  address?: string;
  base: { lat: number; lng: number };
  serviceAreas: ServiceArea[];
  selfPickup: boolean;
  products: { type: ProductType; name: string; capacityPersons?: number }[];
  priceStatus: PriceStatus;
  prices: DirectoryPrice[];
  /** Claimed, or data supplied by the company. */
  verified: boolean;
  /** A linked calendar was read recently enough to say free or booked. */
  availabilityKnown: boolean;
  /** Card URL of the first photo. */
  photo?: string;
  lastCheckedAt?: string;
  websiteUrl?: string;
  socialUrls: string[];
  contacts: { website: boolean; phone: boolean; email: boolean; facebook: boolean; instagram: boolean };
}

export interface RankedCompany {
  company: DirectoryCompany;
  covered?: boolean;
  distanceKm?: number;
}
