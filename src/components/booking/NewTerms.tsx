/** Asks a user who accepted older company terms to accept the current ones, which booking needs. */
// Rendered only when `acceptedCurrentTerms` is false; the page asks, so that it stays one async component.
import Link from "next/link";
import { acceptCompanyTerms } from "@/app/minu/actions";
import { AdminForm, FieldError } from "@/components/admin/form";
import { BUTTON, SUBHEADING } from "@/components/admin/styles";
import { t } from "@/lib/i18n";

export function NewTerms({ slug }: { slug: string }) {
  return (
    <section id="terms" className="flex flex-col gap-2 rounded-lg border border-warn bg-warn-tint p-3 text-sm">
      <h2 className={SUBHEADING}>{t("booking.terms.heading")}</h2>
      <p>{t("booking.terms.intro")}</p>
      <Link href="/firmade-tingimused" target="_blank" prefetch={false} className="underline">
        {t("account.terms.read")}
      </Link>
      <AdminForm
        action={acceptCompanyTerms}
        buttons={
          <button type="submit" className={BUTTON}>
            {t("account.terms.accept")}
          </button>
        }
      >
        <input type="hidden" name="slug" value={slug} />
        <label className="flex items-center gap-2">
          <input type="checkbox" name="accept" />
          {t("account.terms.accept")}
        </label>
        <FieldError name="accept" />
      </AdminForm>
    </section>
  );
}
