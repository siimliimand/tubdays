/**
 * The inquiry form of the company page, for companies that can receive one. A server component: only
 * what the form shows goes to the browser, never the company's email address.
 */
import { connection } from "next/server";
import { Turnstile } from "@/components/turnstile";
import { createDb } from "@/lib/db/client";
import { PRODUCT_TYPES } from "@/lib/db/validation";
import { estonianDate } from "@/lib/directory/today";
import { getBinding } from "@/lib/env";
import { t } from "@/lib/i18n";
import { findInquiryCompany } from "@/lib/inquiry/company";
import { InquiryFields } from "./InquiryFields";

export async function InquiryForm({ slug }: { slug: string }) {
  await connection();
  const company = await findInquiryCompany(createDb(getBinding("DB")), slug);
  if (!company) return null;

  return (
    <section aria-labelledby="inquiry" className="flex flex-col gap-2">
      <h2 id="inquiry" className="text-xl font-semibold">
        {t("inquiry.heading")}
      </h2>
      <p>{t("inquiry.intro")}</p>
      <InquiryFields
        slug={slug}
        today={estonianDate()}
        hasPhone={company.hasPhone}
        productTypes={company.productTypes.length ? company.productTypes : [...PRODUCT_TYPES]}
        turnstile={<Turnstile />}
      />
    </section>
  );
}
