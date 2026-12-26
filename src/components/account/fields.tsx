/**
 * The dashboard's form fields. The names are those the admin's parsers read; see
 * `src/lib/account/forms.ts`. A price has no source or date field: both are set when saving.
 */
import type { ComponentProps, ReactNode } from "react";
import { Field, FieldError } from "@/components/admin/form";
import { HINT, INPUT } from "@/components/admin/styles";
import { NEW_PRODUCT_ROWS } from "@/lib/admin/forms";
import type { CompanyDetail } from "@/lib/admin/queries";
import { DELIVERY_TYPES, PRODUCT_TYPES } from "@/lib/db/validation";
import { PLACES } from "@/lib/geo";
import { t } from "@/lib/i18n";

const COUNTIES = PLACES.filter((place) => place.type === "county");
const GRID = "grid gap-3 sm:grid-cols-2";
const BOX = "rounded border border-zinc-500/30 p-3";

/** Cents as a person types them: 8950 → "89,50", 8000 → "80". */
export const euros = (cents: number | undefined) =>
  cents === undefined ? "" : (cents / 100).toFixed(2).replace(/\.00$/, "").replace(".", ",");

function Input({ name, label, ...props }: { name: string; label: string } & ComponentProps<"input">) {
  return (
    <Field name={name} label={label}>
      <input name={name} className={INPUT} {...props} />
    </Field>
  );
}

function Select({
  name,
  label,
  children,
  ...props
}: { name: string; label: string; children: ReactNode } & ComponentProps<"select">) {
  return (
    <Field name={name} label={label}>
      <select name={name} className={INPUT} {...props}>
        {children}
      </select>
    </Field>
  );
}

function Checkbox({ name, label, ...props }: { name: string; label: string } & ComponentProps<"input">) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" name={name} {...props} />
      {label}
    </label>
  );
}

export function ContactFields({ company }: { company: CompanyDetail["company"] }) {
  const input = (
    name: "website" | "email" | "phone" | "facebook" | "instagram",
    type: "url" | "email" | "tel" | "text" = "text",
  ) => (
    <Input
      name={name}
      type={type}
      // "example.ee" is accepted and completed, which a URL field would refuse.
      inputMode={type === "text" ? "url" : undefined}
      label={t(`admin.field.${name}`)}
      defaultValue={company[name] ?? ""}
    />
  );
  return (
    <div className={GRID}>
      <Field name="description" label={t("admin.field.description")} className="sm:col-span-2">
        <textarea
          name="description"
          rows={6}
          maxLength={5000}
          className={INPUT}
          defaultValue={company.description ?? ""}
        />
      </Field>
      {input("phone", "tel")}
      <div className="flex flex-col gap-1">
        {input("email", "email")}
        <p className={HINT}>{t("account.contacts.emailHint")}</p>
      </div>
      {input("website")}
      {input("facebook")}
      {input("instagram")}
    </div>
  );
}

export function OfferFields({ detail }: { detail: CompanyDetail }) {
  const { products, prices, areas, delivery } = detail;
  const priceOf = (productId: string | null) => euros(prices.find((p) => p.productId === productId)?.amount);
  const rows = [...products, ...Array.from({ length: NEW_PRODUCT_ROWS }, () => undefined)];
  const radius = areas.find((a) => a.type === "radius")?.radiusKm;
  const counties = new Set<string>(areas.flatMap((a) => (a.type === "county" ? (a.countyCodes ?? []) : [])));
  const params = (delivery?.params ?? {}) as {
    amount?: number;
    perKm?: number;
    freeKm?: number;
    minFee?: number;
    bands?: { toKm: number; fee: number }[];
    roundTrip?: boolean;
  };
  const money = (name: "amount" | "perKm" | "minFee") => (
    <Input
      name={`delivery.${name}`}
      label={t(`admin.offer.${name}`)}
      inputMode="decimal"
      defaultValue={euros(params[name])}
    />
  );

  return (
    <>
      <p className={HINT}>{t("account.offer.priceHint")}</p>
      <input type="hidden" name="products" value={rows.length} />
      {rows.map((product, i) => {
        const prefix = `product.${i}`;
        return (
          <fieldset key={product?.id ?? prefix} className={`${GRID} ${BOX}`}>
            <legend className="px-1 text-sm font-medium">
              {product ? t("admin.offer.product") : t("admin.offer.newProduct")}
            </legend>
            <input type="hidden" name={`${prefix}.id`} value={product?.id ?? ""} />
            <Select name={`${prefix}.type`} label={t("admin.offer.type")} defaultValue={product?.type ?? ""}>
              <option value="" />
              {PRODUCT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {t(`admin.product.${type}`)}
                </option>
              ))}
            </Select>
            <Input name={`${prefix}.name`} label={t("admin.offer.name")} defaultValue={product?.name ?? ""} />
            <Input
              name={`${prefix}.capacity`}
              label={t("admin.offer.capacity")}
              inputMode="numeric"
              defaultValue={product?.capacityPersons ?? ""}
            />
            <Input
              name={`${prefix}.price`}
              label={t("admin.offer.price")}
              inputMode="decimal"
              defaultValue={product ? priceOf(product.id) : ""}
            />
            <Checkbox
              name={`${prefix}.active`}
              label={t("admin.offer.active")}
              defaultChecked={product?.active ?? true}
            />
          </fieldset>
        );
      })}
      <p className={HINT}>{t("admin.offer.inactiveHint")}</p>

      <fieldset className={BOX}>
        <legend className="px-1 text-sm font-medium">{t("admin.offer.companyPrice")}</legend>
        <Input name="company.price" label={t("admin.offer.price")} inputMode="decimal" defaultValue={priceOf(null)} />
      </fieldset>

      <fieldset className={`flex flex-col gap-3 ${BOX}`}>
        <legend className="px-1 text-sm font-medium">{t("admin.offer.areas")}</legend>
        <Input name="radiusKm" label={t("admin.offer.radiusKm")} inputMode="decimal" defaultValue={radius ?? ""} />
        <span className="text-sm">{t("admin.offer.counties")}</span>
        <div className="grid grid-cols-2 gap-1 sm:grid-cols-3">
          {COUNTIES.map((county) => (
            <Checkbox
              key={county.countyCode}
              name="county"
              value={county.countyCode}
              label={county.name}
              defaultChecked={counties.has(county.countyCode)}
            />
          ))}
        </div>
        <FieldError name="county" />
        {areas.some((a) => a.type === "polygon") && <p className={HINT}>{t("admin.offer.polygon")}</p>}
      </fieldset>

      <fieldset className={`${GRID} ${BOX}`}>
        <legend className="px-1 text-sm font-medium">{t("admin.offer.delivery")}</legend>
        <Select name="delivery.type" label={t("admin.offer.deliveryType")} defaultValue={delivery?.type ?? ""}>
          <option value="">{t("admin.delivery.unknown")}</option>
          {DELIVERY_TYPES.map((type) => (
            <option key={type} value={type}>
              {t(`admin.delivery.${type}`)}
            </option>
          ))}
        </Select>
        {money("amount")}
        {money("perKm")}
        <Input
          name="delivery.freeKm"
          label={t("admin.offer.freeKm")}
          inputMode="decimal"
          defaultValue={params.freeKm ?? ""}
        />
        {money("minFee")}
        <Input
          name="delivery.bands"
          label={t("admin.offer.bands")}
          defaultValue={params.bands?.map((b) => `${b.toKm}:${euros(b.fee)}`).join("; ") ?? ""}
        />
        <Input
          name="delivery.maxKm"
          label={t("admin.offer.maxKm")}
          inputMode="decimal"
          defaultValue={delivery?.maxKm ?? ""}
        />
        <div className="flex flex-col justify-center gap-1">
          <Checkbox name="delivery.roundTrip" label={t("admin.offer.roundTrip")} defaultChecked={params.roundTrip} />
          <FieldError name="delivery.roundTrip" />
          <Checkbox
            name="delivery.selfPickup"
            label={t("admin.offer.selfPickup")}
            defaultChecked={delivery?.selfPickup}
          />
        </div>
      </fieldset>
    </>
  );
}
