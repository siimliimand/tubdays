/** The pilot switch on the admin company page. The page has checked admin access. */
import { AdminForm } from "@/components/admin/form";
import { HINT, SUBHEADING } from "@/components/admin/styles";
import { accountDb } from "@/lib/account/db";
import { saveBookingPilot } from "@/lib/booking-setup/admin-actions";
import { bookingReady } from "@/lib/booking-setup/ready";
import { readSettings } from "@/lib/booking-setup/store";
import { t } from "@/lib/i18n";

export async function BookingPilot({ companyId }: { companyId: string }) {
  const db = accountDb();
  const [settings, { on }] = await Promise.all([readSettings(db, companyId), bookingReady(db, companyId, new Date())]);
  const allowed = settings?.allowed ?? false;
  return (
    <section className="flex flex-col gap-3">
      <h2 className={SUBHEADING}>{t("setup.pilot.heading")}</h2>
      <p className={HINT}>{t(on ? "setup.pilot.on" : "setup.pilot.off")}</p>
      <AdminForm action={saveBookingPilot} version={String(allowed)}>
        <input type="hidden" name="id" value={companyId} />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="allowed" defaultChecked={allowed} />
          {t("setup.pilot.allowed")}
        </label>
      </AdminForm>
    </section>
  );
}
