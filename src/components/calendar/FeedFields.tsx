/** The fields of one calendar. The stored link is never sent back to the browser. */
import { Field } from "@/components/admin/form";
import { HINT, INPUT } from "@/components/admin/styles";
import type { ListedFeed } from "@/lib/calendar/feeds";
import { MAX_LABEL } from "@/lib/calendar/forms";
import { PRODUCT_TYPES } from "@/lib/db/validation";
import { message } from "@/lib/directory/format";
import { t } from "@/lib/i18n";

export interface UnitChoice {
  id: string;
  name: string;
  active: boolean;
}

export function FeedFields({
  feed,
  units = [],
  unitId = feed?.unitId ?? "",
}: {
  feed?: ListedFeed;
  /** Also inactive ones, so that saving keeps a calendar where it is. */
  units?: readonly UnitChoice[];
  /** Preselected. */
  unitId?: string;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field name="label" label={t("calendar.field.label")}>
        <input name="label" className={INPUT} maxLength={MAX_LABEL} defaultValue={feed?.label} />
      </Field>
      <Field name="productType" label={t("calendar.field.productType")}>
        <select name="productType" className={INPUT} defaultValue={feed?.productType ?? ""}>
          <option value="">{t("calendar.field.anyType")}</option>
          {PRODUCT_TYPES.map((type) => (
            <option key={type} value={type}>
              {t(`admin.product.${type}`)}
            </option>
          ))}
        </select>
      </Field>
      {units.length > 0 && (
        <Field name="unitId" label={t("setup.feed.unit")} className="sm:col-span-2">
          <select name="unitId" className={INPUT} defaultValue={unitId}>
            <option value="">{t("setup.feed.none")}</option>
            {units.map((unit) => (
              <option key={unit.id} value={unit.id}>
                {unit.active ? unit.name : message("setup.feed.inactive", { name: unit.name })}
              </option>
            ))}
          </select>
        </Field>
      )}
      <Field name="url" label={t(feed ? "calendar.field.newUrl" : "calendar.field.url")} className="sm:col-span-2">
        <input name="url" type="text" inputMode="url" autoComplete="off" spellCheck={false} className={INPUT} />
      </Field>
      <label className="flex items-center gap-2 text-sm sm:col-span-2">
        <input type="checkbox" name="allDayOnly" defaultChecked={feed?.allDayOnly} />
        {t("calendar.field.allDayOnly")}
      </label>
      <Field name="include" label={t("calendar.field.include")}>
        <input name="include" className={INPUT} defaultValue={feed?.includeKeywords.join(", ")} />
      </Field>
      <Field name="exclude" label={t("calendar.field.exclude")}>
        <input name="exclude" className={INPUT} defaultValue={feed?.excludeKeywords.join(", ")} />
      </Field>
      <p className={`${HINT} sm:col-span-2`}>{t("calendar.field.filterHint")}</p>
    </div>
  );
}
