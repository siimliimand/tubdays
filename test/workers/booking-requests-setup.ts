/** A company that takes bookings, for the booking request tests. All companies here are fictional. */
import { TERMS_VERSION } from "@/lib/account/terms";
import {
  accountUser,
  bookingSettings,
  company,
  companyUser,
  deliveryRule,
  product,
  productRate,
  serviceArea,
  unit,
} from "@/lib/db/schema";
import type { Geocoder } from "@/lib/geo/types";
import { db, row } from "./admin-helpers";

export const NOW = new Date("2027-06-01T09:00:00Z");

export const ADDRESS = "Tartu maakond, Tartu linn, Riia 1";

export const geocoder: Geocoder = {
  search: async () => ({
    ok: true,
    suggestions: [{ label: ADDRESS, settlement: "Tartu linn", lat: 58.3712, lng: 26.7151, countyCode: "EE-79" }],
  }),
};

/** One tub, 80 € a day, delivery for 20 € or pick-up. */
export async function bookableCompany(slug = "acme", name = "Acme Tünnid") {
  await db
    .insert(company)
    .values(row(slug, { name, status: "claimed", email: `info@${slug}.example`, phone: "+372 5000 0001" }));
  await db.insert(accountUser).values({ id: `${slug}-u`, email: `owner@${slug}.example`, createdAt: "2027-01-01" });
  await db.insert(companyUser).values({
    companyId: slug,
    userId: `${slug}-u`,
    termsVersion: TERMS_VERSION,
    termsAcceptedAt: "2027-01-01",
    createdAt: "2027-01-01",
  });
  await db.insert(product).values({ id: `${slug}-p`, companyId: slug, type: "wood_tub", name: "Suur tünn" });
  await db
    .insert(productRate)
    .values({ productId: `${slug}-p`, weekday: 8000, weekend: 8000, holiday: 8000, confirmedAt: "2027-05-01" });
  await db.insert(unit).values({ id: `${slug}-1`, productId: `${slug}-p`, name: "Tünn 1", sortOrder: 1 });
  await db
    .insert(deliveryRule)
    .values({ companyId: slug, type: "fixed", params: { amount: 2000 }, selfPickup: true });
  await db.insert(serviceArea).values({ companyId: slug, type: "radius", radiusKm: 100 });
  await db.insert(bookingSettings).values({
    companyId: slug,
    allowed: true,
    enabled: true,
    deliveryFrom: "10:00",
    deliveryTo: "12:00",
    pickupBy: "11:00",
    rentalTerms: "Tünni ei tohi liigutada.",
    cancellationPolicy: "Tühistamine tasuta kuni 3 päeva ette.",
    updatedAt: "2027-05-01T00:00:00.000Z",
  });
}

export async function cleanDatabase() {
  await db.delete(company);
  await db.delete(accountUser);
}
