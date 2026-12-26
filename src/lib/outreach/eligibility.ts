/** Who may be sent an invitation (docs/05 §5.5). The preview page and the send both ask here. */
import { addDays, type LocalDate as CalendarDate } from "@/lib/availability";
import type { CompanyStatus } from "@/lib/admin/queries";
import type { CompanyType } from "@/lib/db/validation";
import type { LocalDate } from "@/lib/pricing";

/** A company is not emailed again this soon after any contact with it. */
export const CONTACT_PAUSE_DAYS = 30;

export type Refusal = "notUnclaimed" | "noEmail" | "doNotContact" | "soleTrader" | "recent";

export interface Target {
  status: CompanyStatus;
  type: CompanyType;
  email: string | null;
  /** `null` without an outreach row. */
  doNotContact: boolean | null;
  lastContactAt: string | null;
}

/** The latest last-contact date that allows writing again on `today`. */
export const latestAllowedContact = (today: LocalDate): string => addDays(today as string as CalendarDate, -CONTACT_PAUSE_DAYS);

/** Why this company may not be emailed, or `null` when it may. */
export function refusalFor(target: Target, today: LocalDate): Refusal | null {
  // Unclaimed is also public: hidden and removed are statuses of their own.
  if (target.status !== "unclaimed") return "notUnclaimed";
  if (target.doNotContact) return "doNotContact";
  // A sole trader is a natural person: they are called instead.
  if (target.type === "FIE") return "soleTrader";
  if (!target.email) return "noEmail";
  if (target.lastContactAt && target.lastContactAt > latestAllowedContact(today)) return "recent";
  return null;
}

/** An unknown type may hide a sole trader, so the admin has to say it is not one. */
export const needsTypeConfirmation = (type: CompanyType): boolean => type === "unknown";
