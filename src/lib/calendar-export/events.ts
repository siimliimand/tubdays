/**
 * What an export link shows: bookings, unanswered requests and blocked days. The file ends up in
 * third-party calendars, so nothing about a customer is even read here, nor a block's note. Busy times
 * from the company's own calendars are not exported back.
 */
import { and, asc, eq, gt, inArray, or } from "drizzle-orm";
import { asInstant } from "@/lib/availability";
import type { Db } from "@/lib/db/client";
import { block, booking, product, unit } from "@/lib/db/schema";
import { message } from "@/lib/directory/format";
import { PORTAL_UID_DOMAIN } from "@/lib/ical";
import type { ExportLink } from "./links";
import type { ExportEvent } from "./write";

/** How far back ended events stay in the file. */
export const PAST_DAYS = 30;

export async function exportEvents(
  db: Db,
  { companyId, unitId, slug }: ExportLink,
  origin: string,
  now: Date,
): Promise<ExportEvent[]> {
  const since = now.getTime() - PAST_DAYS * 86_400_000;
  const [bookings, blocks] = await Promise.all([
    db
      .select({
        id: booking.id,
        status: booking.status,
        start: booking.startsAt,
        end: booking.endsAt,
        unitName: unit.name,
      })
      .from(booking)
      .leftJoin(unit, eq(unit.id, booking.unitId))
      .where(
        and(
          eq(booking.companyId, companyId),
          unitId === null ? undefined : eq(booking.unitId, unitId),
          gt(booking.endsAt, since),
          or(
            inArray(booking.status, ["confirmed", "completed"]),
            // A request holds its unit only until it expires.
            and(eq(booking.status, "request"), gt(booking.expiresAt, now.getTime())),
          ),
        ),
      )
      .orderBy(asc(booking.startsAt), asc(booking.id)),
    db
      .select({ id: block.id, start: block.start, end: block.end, unitName: unit.name })
      .from(block)
      .innerJoin(unit, eq(unit.id, block.unitId))
      .innerJoin(product, eq(product.id, unit.productId))
      .where(
        and(
          eq(product.companyId, companyId),
          unitId === null ? undefined : eq(block.unitId, unitId),
          gt(block.end, since),
        ),
      )
      .orderBy(asc(block.start), asc(block.id)),
  ]);

  const description = `${origin}/minu/${encodeURIComponent(slug)}/broneeringud`;
  const event = (
    kind: "booking" | "block",
    { id, start, end, unitName }: { id: string; start: number; end: number; unitName: string | null },
    tentative: boolean,
  ): ExportEvent => {
    const title = message(tentative ? "export.event.request" : "export.event.booking");
    return {
      uid: `${kind}-${id}@${PORTAL_UID_DOMAIN}`,
      start: asInstant(start),
      end: asInstant(end),
      summary: unitName ? `${unitName}: ${title}` : title,
      description,
      tentative,
    };
  };

  return [
    ...bookings.map((found) => event("booking", found, found.status === "request")),
    ...blocks.map((found) => event("block", found, false)),
  ];
}
