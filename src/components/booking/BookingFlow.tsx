/**
 * The booking form of one company. Renders nothing when the company takes no bookings: ask
 * `isBookingOpen` to show something else instead. It neither redirects nor sets cookies, so that it
 * works framed on a company's own site.
 *
 * `channel` comes from the route that renders it, never from the request.
 */
import { connection } from "next/server";
import { Turnstile } from "@/components/turnstile";
import { findBookingCompany } from "@/lib/booking/company";
import type { CustomerChannel } from "@/lib/booking/types";
import { createDb } from "@/lib/db/client";
import { estonianDate } from "@/lib/directory/today";
import { getBinding } from "@/lib/env";
import { t } from "@/lib/i18n";
import { BookingForm, type BookingFormProps } from "./BookingForm";

export async function BookingFlow({
  slug,
  channel,
  days,
}: {
  slug: string;
  channel: CustomerChannel;
  days?: BookingFormProps["days"];
}) {
  await connection();
  const company = await findBookingCompany(createDb(getBinding("DB")), slug, new Date());
  if (!company) return null;
  const { listing, settings } = company;
  const { extras, deliveryRule } = listing.pricing!;

  return (
    <section aria-labelledby="booking" className="flex flex-col gap-4">
      <h2 id="booking" className="text-xl font-bold">
        {t("booking.heading")}
      </h2>
      <p>{t("booking.intro")}</p>
      <BookingForm
        slug={slug}
        channel={channel}
        today={estonianDate()}
        company={{
          name: company.name,
          legalName: company.legalName,
          registryCode: company.registryCode,
          phone: company.phone,
          email: company.email,
        }}
        products={company.products.map(({ id, name }) => ({ id, name }))}
        extras={[...extras]}
        delivery={deliveryRule !== null && listing.serviceAreas.length > 0}
        pickup={listing.selfPickup}
        terms={settings}
        days={days}
        turnstile={<Turnstile />}
      />
    </section>
  );
}
