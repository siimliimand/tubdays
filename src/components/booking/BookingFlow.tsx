import type { CustomerChannel } from "@/lib/booking/types";

/**
 * The booking form of one company. Renders nothing when the company takes no bookings: ask
 * `isBookingOpen` to show something else instead. Stub until the flow is built.
 *
 * `channel` comes from the route that renders it, never from the request.
 */
export async function BookingFlow(props: { slug: string; channel: CustomerChannel }) {
  void props;
  return null;
}
