"use server";

/** Public: anyone can POST to these, so every check is in the functions they call. */
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createDb } from "@/lib/db/client";
import { getBinding, getEnv } from "@/lib/env";
import { t } from "@/lib/i18n";
import { findBookingCompany } from "./company";
import { cancelBooking, verifyBooking } from "./customer";
import type { BookingState, Preview, Selection } from "./form";
import { bookingGeocoder } from "./geocoder";
import { makeOffer } from "./offer";
import { submitBooking } from "./submit";
import type { CustomerChannel } from "./types";

const db = () => createDb(getBinding("DB"));

/** The exact price of a selection, and whether it is free. */
export async function previewBooking(slug: string, selection: Selection): Promise<Preview> {
  const ip = (await headers()).get("cf-connecting-ip") ?? "unknown";
  const { success } = await getBinding("ADDRESS_RATE_LIMIT").limit({ key: `quote:${ip}` });
  if (!success) return { ok: false, message: t("booking.error.rateLimit") };
  const now = new Date();
  const company = await findBookingCompany(db(), String(slug), now);
  if (!company) return { ok: false, message: t("booking.error.closed") };
  const result = await makeOffer(db(), company, selection, bookingGeocoder(), now);
  if (!result.ok) return { ok: false, message: result.message, field: result.field };
  return { ok: true, total: result.offer.total, lines: result.offer.lines };
}

export async function sendBooking(
  slug: string,
  channel: CustomerChannel,
  _state: BookingState,
  form: FormData,
): Promise<BookingState> {
  const sent = await headers();
  const visitor = { ip: sent.get("cf-connecting-ip"), origin: sent.get("origin"), host: sent.get("host") };
  // A bound argument comes back from the browser, so it is checked like anything else.
  const from: CustomerChannel = channel === "widget" || channel === "link" ? channel : "portal";
  return submitBooking(form, { slug: String(slug), channel: from }, visitor, bookingGeocoder());
}

const page = (token: string) => `/broneering/${encodeURIComponent(token)}`;

export async function verifyRequest(form: FormData): Promise<void> {
  const token = String(form.get("token") ?? "");
  const result = await verifyBooking(db(), getEnv(), token, new Date());
  redirect(`${page(token)}?tulemus=${result}`);
}

export async function cancelRequest(form: FormData): Promise<void> {
  const token = String(form.get("token") ?? "");
  const cancelled = await cancelBooking(db(), getEnv(), token, new Date());
  redirect(`${page(token)}?tulemus=${cancelled ? "cancelled" : "kept"}`);
}
