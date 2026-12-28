/** Whether a company takes booking requests right now, for the pages around the form. Server code only. */
import { connection } from "next/server";
import { companiesWithBooking } from "@/lib/booking-setup/ready";
import { createDb } from "@/lib/db/client";
import { getBinding } from "@/lib/env";

export async function isBookingOpen(slug: string): Promise<boolean> {
  await connection();
  return (await companiesWithBooking(createDb(getBinding("DB")), new Date(), slug)).size > 0;
}
