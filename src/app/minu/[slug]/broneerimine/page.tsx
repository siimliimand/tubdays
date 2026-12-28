import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminForm, Field, FieldError } from "@/components/admin/form";
import { BUTTON, HEADING, HINT, INPUT, ROW, SUBHEADING } from "@/components/admin/styles";
import { Checklist } from "@/components/booking-setup/Checklist";
import { accountDb } from "@/lib/account/db";
import { requireCompany } from "@/lib/account/session";
import { MAX_BUFFER_HOURS, MAX_TEXT, MAX_UNIT_NAME } from "@/lib/booking-setup/forms";
import { bookingReady } from "@/lib/booking-setup/ready";
import { readInventory, readSettings } from "@/lib/booking-setup/store";
import { cancellationTemplate, rentalTermsTemplate, TIME_DEFAULTS } from "@/lib/booking-setup/templates";
import { t } from "@/lib/i18n";
import { saveBookingSettings, saveCompanyUnits, switchBooking } from "./actions";

export const metadata: Metadata = { title: t("setup.links.broneerimine") };
export const instant = false;

export default async function BookingSettingsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { access } = await requireCompany((await params).slug);
  const dashboard = `/minu/${encodeURIComponent(access.slug)}`;
  // The dashboard says why nothing can be changed, or asks for the terms.
  if (!access.editable) redirect(dashboard);
  const db = accountDb();
  const [{ missing, enabled, on }, { products, units }, settings] = await Promise.all([
    bookingReady(db, access.id, new Date()),
    readInventory(db, access.id),
    readSettings(db, access.id),
  ]);
  const active = products.filter((product) => product.active);
  const slug = <input type="hidden" name="slug" value={access.slug} />;

  return (
    <>
      <header className="flex flex-col gap-1">
        <Link href={dashboard} prefetch={false} className="text-sm underline">
          {t("setup.back")}
        </Link>
        <h1 className={HEADING}>{t("setup.links.broneerimine")}</h1>
        <p className={HINT}>{t("setup.intro")}</p>
      </header>

      <section className="flex flex-col gap-2">
        <p role="status" className="font-medium">
          {t(on ? "setup.state.on" : enabled ? "setup.state.broken" : "setup.state.off")}
        </p>
        {missing.length > 0 && (
          <>
            <p className={HINT}>{t("setup.checklist")}</p>
            <Checklist slug={access.slug} missing={missing} />
          </>
        )}
        {(enabled || missing.length === 0) && (
          <AdminForm
            action={switchBooking}
            version={String(enabled)}
            buttons={
              <button type="submit" name="enabled" value={enabled ? "off" : "on"} className={BUTTON}>
                {t(enabled ? "setup.switch.off" : "setup.switch.on")}
              </button>
            }
          >
            {slug}
          </AdminForm>
        )}
      </section>

      <section id="units" className={`${ROW} flex flex-col gap-3 pt-4`}>
        <h2 className={SUBHEADING}>{t("setup.units.heading")}</h2>
        <p className={HINT}>{t("setup.units.intro")}</p>
        {active.length === 0 ? (
          <Link href={dashboard} prefetch={false} className="underline">
            {t("setup.units.noProducts")}
          </Link>
        ) : (
          // Rebuilt from the stored values when they change, so new units get their ids.
          <AdminForm action={saveCompanyUnits} version={JSON.stringify([active, units])}>
            {slug}
            {active.map((product) => {
              const own = units.filter((unit) => unit.productId === product.id);
              return (
                <fieldset key={product.id} className="flex flex-col gap-3">
                  <legend className="pb-2 font-medium">{product.name}</legend>
                  {own.map((unit) => (
                    <div key={unit.id} className="flex flex-wrap items-end gap-3">
                      <Field name={`unit.${unit.id}.name`} label={t("setup.units.name")} className="grow">
                        <input
                          name={`unit.${unit.id}.name`}
                          className={INPUT}
                          maxLength={MAX_UNIT_NAME}
                          defaultValue={unit.name}
                        />
                      </Field>
                      <label className="flex items-center gap-2 py-1 text-sm">
                        <input type="checkbox" name={`unit.${unit.id}.active`} defaultChecked={unit.active} />
                        {t("setup.units.active")}
                      </label>
                    </div>
                  ))}
                  <Field name={`new.${product.id}`} label={t(own.length ? "setup.units.add" : "setup.units.first")}>
                    <input
                      name={`new.${product.id}`}
                      className={INPUT}
                      maxLength={MAX_UNIT_NAME}
                      defaultValue={own.length ? "" : product.name.slice(0, MAX_UNIT_NAME)}
                    />
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field name={`before.${product.id}`} label={t("setup.buffer.before")}>
                      <input
                        name={`before.${product.id}`}
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={MAX_BUFFER_HOURS}
                        className={INPUT}
                        defaultValue={product.beforeHours ?? 0}
                      />
                    </Field>
                    <Field name={`after.${product.id}`} label={t("setup.buffer.after")}>
                      <input
                        name={`after.${product.id}`}
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={MAX_BUFFER_HOURS}
                        className={INPUT}
                        defaultValue={product.afterHours ?? 0}
                      />
                    </Field>
                  </div>
                </fieldset>
              );
            })}
            <FieldError name="units" />
            <p className={HINT}>{t("setup.buffer.hint")}</p>
          </AdminForm>
        )}
      </section>

      <section id="times" className={`${ROW} flex flex-col gap-3 pt-4`}>
        <h2 className={SUBHEADING}>{t("setup.times.heading")}</h2>
        <p className={HINT}>{t("setup.times.intro")}</p>
        {!settings?.rentalTerms && <p className="text-sm">{t("setup.template.hint")}</p>}
        <AdminForm action={saveBookingSettings} version={settings?.updatedAt}>
          {slug}
          <div className="grid gap-3 sm:grid-cols-3">
            {(["deliveryFrom", "deliveryTo", "pickupBy"] as const).map((name) => (
              <Field key={name} name={name} label={t(`setup.times.${name}`)}>
                <input name={name} type="time" className={INPUT} defaultValue={settings?.[name] ?? TIME_DEFAULTS[name]} />
              </Field>
            ))}
          </div>
          <Field name="rentalTerms" label={t("setup.texts.terms")}>
            <textarea
              name="rentalTerms"
              rows={10}
              maxLength={MAX_TEXT}
              className={INPUT}
              defaultValue={settings?.rentalTerms ?? rentalTermsTemplate()}
            />
          </Field>
          <Field name="cancellationPolicy" label={t("setup.texts.cancellation")}>
            <textarea
              name="cancellationPolicy"
              rows={6}
              maxLength={MAX_TEXT}
              className={INPUT}
              defaultValue={settings?.cancellationPolicy ?? cancellationTemplate()}
            />
          </Field>
        </AdminForm>
      </section>
    </>
  );
}
