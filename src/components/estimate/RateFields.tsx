/** The fields of the confirmed prices form; `parseRates` reads them. */
import { euros } from "@/components/account/fields";
import { Field, FieldError } from "@/components/admin/form";
import { HINT, INPUT } from "@/components/admin/styles";
import type { CompanyDetail } from "@/lib/admin/queries";
import { EXTRA_PRICE_TYPES } from "@/lib/db/validation";
import { MAX_EXTRAS, NEW_EXTRA_ROWS, type readRates } from "@/lib/estimate/rates";
import { formatDate, message } from "@/lib/directory/format";
import { t } from "@/lib/i18n";

const GRID = "grid gap-3 sm:grid-cols-2";
const BOX = "rounded border border-zinc-500/30 p-3";

type Stored = Awaited<ReturnType<typeof readRates>>;

export function RateFields({ products, rates, extras }: { products: CompanyDetail["products"] } & Stored) {
  const rows = [...extras, ...Array.from({ length: Math.min(NEW_EXTRA_ROWS, MAX_EXTRAS - extras.length) }, () => null)];

  return (
    <>
      {products.map(({ id, name }) => {
        const rate = rates.find((row) => row.productId === id);
        const money = (field: "weekday" | "weekend" | "holiday" | "extraDay") => (
          <Field name={`rate.${id}.${field}`} label={t(`estimate.rates.${field}`)}>
            <input
              name={`rate.${id}.${field}`}
              inputMode="decimal"
              className={INPUT}
              defaultValue={euros(rate?.[field] ?? undefined)}
            />
          </Field>
        );
        return (
          <fieldset key={id} className={`${GRID} ${BOX}`}>
            <legend className="px-1 text-sm font-medium">{name}</legend>
            {money("weekday")}
            {money("weekend")}
            {money("holiday")}
            {money("extraDay")}
            <Field name={`rate.${id}.minDays`} label={t("estimate.rates.minDays")}>
              <input name={`rate.${id}.minDays`} inputMode="numeric" className={INPUT} defaultValue={rate?.minDays ?? ""} />
            </Field>
            {rate && (
              <p className={HINT}>{message("estimate.rates.confirmed", { date: formatDate(rate.confirmedAt) })}</p>
            )}
          </fieldset>
        );
      })}

      <fieldset className={`flex flex-col gap-3 ${BOX}`}>
        <legend className="px-1 text-sm font-medium">{t("estimate.extras.heading")}</legend>
        <p className={HINT}>{t("estimate.extras.intro")}</p>
        <input type="hidden" name="extras" value={rows.length} />
        {rows.map((extra, i) => (
          <div key={extra?.id ?? `new-${i}`} className={GRID}>
            <input type="hidden" name={`extra.${i}.id`} value={extra?.id ?? ""} />
            <Field name={`extra.${i}.name`} label={t("estimate.extras.name")}>
              <input name={`extra.${i}.name`} maxLength={100} className={INPUT} defaultValue={extra?.name ?? ""} />
            </Field>
            <Field name={`extra.${i}.price`} label={t("estimate.extras.price")}>
              <input name={`extra.${i}.price`} inputMode="decimal" className={INPUT} defaultValue={euros(extra?.price)} />
            </Field>
            <Field name={`extra.${i}.type`} label={t("estimate.extras.type")}>
              <select name={`extra.${i}.type`} className={INPUT} defaultValue={extra?.priceType ?? "per_booking"}>
                {EXTRA_PRICE_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {t(`estimate.extras.${type}`)}
                  </option>
                ))}
              </select>
            </Field>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name={`extra.${i}.mandatory`} defaultChecked={extra?.mandatory} />
              {t("estimate.extras.mandatory")}
            </label>
          </div>
        ))}
        <FieldError name="extras" />
      </fieldset>

      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="confirm" className="mt-1" />
        {t("estimate.rates.confirm")}
      </label>
      <FieldError name="confirm" />
    </>
  );
}
