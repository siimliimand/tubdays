/**
 * Shown to the admin before anything that turns a company's booking off: removal, hiding or undoing
 * the claim (docs/10 §10.2). Callers check that the visitor is the admin.
 */
import { futureBookingCount } from "@/lib/booking/manage";
import { createDb } from "@/lib/db/client";
import { message } from "@/lib/directory/format";
import { getBinding } from "@/lib/env";

export async function FutureBookingsWarning({ companyId }: { companyId: string }) {
  const count = await futureBookingCount(createDb(getBinding("DB")), companyId, new Date());
  if (!count) return null;
  return (
    <p role="alert" className="rounded-lg border border-warn bg-warn-tint p-3 text-sm">
      {message("booking.admin.futureBookings", { count })}
    </p>
  );
}
