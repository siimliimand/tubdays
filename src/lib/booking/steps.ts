/**
 * What happens to a booking as time passes. Every step reads the row again and does nothing when the
 * status has moved on, so a late or repeated step is harmless. Server code only.
 */
import { eq } from "drizzle-orm";
import type { Db } from "../db/client";
import { booking } from "../db/schema";
import { notify } from "./notify";
import { COMPANY_REMINDER_AFTER_MS } from "./status";
import { changeStatus } from "./store";

/** The customer is reminded this long before the rental. */
export const CUSTOMER_REMINDER_BEFORE_MS = 48 * 3_600_000;

export type StepName = "remind company" | "expire" | "remind customer" | "complete";

export interface PlannedStep {
  name: StepName;
  /** UTC epoch ms. */
  at: number;
}

const read = (db: Db, id: string) => db.select().from(booking).where(eq(booking.id, id)).get();

/** The steps still ahead of a held or confirmed booking, earliest first. Times only, nothing personal. */
export async function planSteps(db: Db, id: string): Promise<PlannedStep[]> {
  const row = await read(db, id);
  if (!row || (row.status !== "request" && row.status !== "confirmed")) return [];
  const steps: PlannedStep[] = [];
  if (row.status === "request" && row.requestedAt !== null && row.expiresAt !== null) {
    const reminder = row.requestedAt + COMPANY_REMINDER_AFTER_MS;
    if (reminder < row.expiresAt) steps.push({ name: "remind company", at: reminder });
    steps.push({ name: "expire", at: row.expiresAt });
  }
  steps.push({ name: "remind customer", at: row.startsAt - CUSTOMER_REMINDER_BEFORE_MS });
  steps.push({ name: "complete", at: row.blockEnd });
  return steps.sort((a, b) => a.at - b.at);
}

/** True when nothing more can happen to the booking. */
export async function runStep(db: Db, env: Cloudflare.Env, id: string, name: StepName, now: Date): Promise<boolean> {
  const row = await read(db, id);
  if (!row) return true;
  const time = now.getTime();

  if (name === "remind company" && row.status === "request" && row.expiresAt! > time) {
    await notify(db, env, row, { kind: "reminder", to: "company" });
  }
  if (name === "expire") {
    const expired = await changeStatus(db, id, "expire", time);
    if (expired) await notify(db, env, expired, { kind: "expired", to: "both" });
  }
  if (name === "remind customer" && row.status === "confirmed") {
    // Confirmed any later than this, the confirmation itself was the reminder.
    const due = row.startsAt - CUSTOMER_REMINDER_BEFORE_MS;
    if (Date.parse(row.decidedAt ?? "") < due && time < row.startsAt) {
      await notify(db, env, row, { kind: "reminder", to: "customer" });
    }
  }
  if (name === "complete") await changeStatus(db, id, "complete", time);

  const status = (await read(db, id))?.status;
  return status !== "request" && status !== "confirmed";
}
