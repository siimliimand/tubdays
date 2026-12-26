import Link from "next/link";
import { SUBHEADING } from "@/components/admin/styles";
import { t } from "@/lib/i18n";

/** The dashboard's way to the confirmed prices page. */
export function RatesLink({ slug }: { slug: string }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className={SUBHEADING}>{t("estimate.rates.title")}</h2>
      <p className="text-sm">{t("estimate.rates.intro")}</p>
      <Link href={`/minu/${encodeURIComponent(slug)}/hinnad`} prefetch={false} className="self-start underline">
        {t("estimate.rates.manage")}
      </Link>
    </section>
  );
}
