/** The two emails of an inquiry, as plain text. */
import { formatDate, message } from "@/lib/directory/format";
import { t, type MessageKey } from "@/lib/i18n";
import type { Inquiry } from "./types";

export interface EmailText {
  subject: string;
  text: string;
}

export interface InquiryCompanyRef {
  companyName: string;
  /** The company's page on the portal. */
  companyUrl: string;
}

const dates = ({ dateFrom, dateTo }: Pick<Inquiry, "dateFrom" | "dateTo">) =>
  dateFrom === dateTo ? formatDate(dateFrom) : `${formatDate(dateFrom)} – ${formatDate(dateTo)}`;

/** "Label: value" lines; a field the customer left empty has no line. */
function lines(fields: [MessageKey, string | number | null | undefined][]): string {
  return fields
    .filter(([, value]) => value !== null && value !== undefined)
    .map(([label, value]) => `${t(label)}: ${value}`)
    .join("\n");
}

const product = (type: Inquiry["productType"]) => (type ? t(`directory.product.${type}`) : null);

/** Everything the customer wrote. Send it with the customer as the reply address. */
export function companyEmail(inquiry: Inquiry, { companyUrl }: InquiryCompanyRef, contact: string): EmailText {
  return {
    subject: message("inquiry.email.company.subject", { dates: dates(inquiry), place: inquiry.place }),
    text: [
      t("inquiry.email.greeting"),
      t("inquiry.email.company.intro"),
      lines([
        ["inquiry.email.label.dates", dates(inquiry)],
        ["inquiry.email.label.place", inquiry.place],
        ["inquiry.email.label.product", product(inquiry.productType)],
        ["inquiry.email.label.people", inquiry.people],
        ["inquiry.email.label.name", inquiry.name],
        ["inquiry.email.label.email", inquiry.email],
        ["inquiry.email.label.phone", inquiry.phone],
      ]),
      ...(inquiry.message ? [`${t("inquiry.email.label.message")}:\n${inquiry.message}`] : []),
      t("inquiry.email.company.reply"),
      message("inquiry.email.company.footer", { url: companyUrl, contact }),
    ].join("\n\n"),
  };
}

/** The place is the one thing the customer typed that goes back to them: keep it from becoming a link. */
const unlinked = (text: string) => text.replace(/@|:\/\//g, " ").replace(/[.。．｡](?=\p{L})/gu, ". ");

/**
 * Anyone can type any address into the form, so this carries no name and no free message: the form
 * must not deliver a spammer's text to a third party.
 */
export function confirmationEmail(
  inquiry: Pick<Inquiry, "dateFrom" | "dateTo" | "place" | "productType">,
  { companyName, companyUrl }: InquiryCompanyRef,
): EmailText {
  return {
    subject: message("inquiry.email.confirmation.subject", { company: companyName }),
    text: [
      t("inquiry.email.greeting"),
      message("inquiry.email.confirmation.intro", { company: companyName }),
      lines([
        ["inquiry.email.label.dates", dates(inquiry)],
        ["inquiry.email.label.place", unlinked(inquiry.place)],
        ["inquiry.email.label.product", product(inquiry.productType)],
      ]),
      message("inquiry.email.confirmation.next", { url: companyUrl }),
      t("inquiry.email.confirmation.ignore"),
    ].join("\n\n"),
  };
}
