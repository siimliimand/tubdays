/** The texts a company starts from and edits. It is responsible for what it saves. */
import { t } from "@/lib/i18n";

export const TIME_DEFAULTS = { deliveryFrom: "16:00", deliveryTo: "18:00", pickupBy: "12:00" } as const;

export const rentalTermsTemplate = (): string => t("setup.template.terms");
export const cancellationTemplate = (): string => t("setup.template.cancellation");
