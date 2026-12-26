/** The dashboard's switch for the monthly statistics email. A server component. */
import { BUTTON, HINT, SUBHEADING } from "@/components/admin/styles";
import { accountDb } from "@/lib/account/db";
import { requireCompany } from "@/lib/account/session";
import { t } from "@/lib/i18n";
import { switchStatsEmail } from "@/lib/outreach/actions";
import { statsEmailOn } from "@/lib/outreach/preference";

export async function StatsEmailToggle({ slug }: { slug: string }) {
  const { user, access } = await requireCompany(slug);
  const on = await statsEmailOn(accountDb(), access.id, user.id);

  return (
    <section className="flex flex-col gap-2">
      <h2 className={SUBHEADING}>{t("outreach.stats.heading")}</h2>
      <p className={HINT}>{t(on ? "outreach.stats.on" : "outreach.stats.off")}</p>
      <form action={switchStatsEmail}>
        <input type="hidden" name="slug" value={slug} />
        <input type="hidden" name="on" value={on ? "0" : "1"} />
        <button type="submit" className={BUTTON}>
          {t(on ? "outreach.stats.turnOff" : "outreach.stats.turnOn")}
        </button>
      </form>
    </section>
  );
}
