/** The fields of the company page's forms, filled from the stored rows. */
import type { ComponentProps, ReactNode } from "react";
import { NEW_PRODUCT_ROWS } from "@/lib/admin/forms";
import type { CompanyDetail } from "@/lib/admin/queries";
import { COMPANY_STATUSES, COMPANY_TYPES, DELIVERY_TYPES, OUTREACH_STATUSES, PRODUCT_TYPES } from "@/lib/db/validation";
import { PLACES } from "@/lib/geo";
import { t } from "@/lib/i18n";
import type { LocalDate } from "@/lib/pricing";
import { Field, FieldError } from "./form";
import { HINT, INPUT } from "./styles";

const COUNTIES = PLACES.filter((place) => place.type === "county");
const GRID = "grid gap-3 sm:grid-cols-2";

/** Cents as a person types them: 8950 → "89,50", 8000 → "80". */
const euros = (cents: number | undefined) =>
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

export function DetailsFields({ company }: { company: CompanyDetail["company"] }) {
  const text = (
    name: "name" | "legalName" | "registryCode" | "website" | "email" | "phone" | "facebook" | "instagram" | "address",
  ) => <Input name={name} label={t(`admin.field.${name}`)} defaultValue={company[name] ?? ""} />;
  // Hiding and removing have their own form; here such a status can only be kept or left.
  const statuses = COMPANY_STATUSES.filter((s) => s === "unclaimed" || s === "claimed" || s === company.status);

  return (
    <div className={GRID}>
      <input type="hidden" name="previousStatus" value={company.status} />
      {text("name")}
      {text("legalName")}
      {text("registryCode")}
      <Select name="type" label={t("admin.field.type")} defaultValue={company.type}>
        {COMPANY_TYPES.map((type) => (
          <option key={type} value={type}>
            {t(`admin.companyType.${type}`)}
          </option>
        ))}
      </Select>
      <Field name="description" label={t("admin.field.description")} className="sm:col-span-2">
        <textarea name="description" rows={4} className={INPUT} defaultValue={company.description ?? ""} />
      </Field>
      {text("website")}
      {text("email")}
      {text("phone")}
      {text("facebook")}
      {text("instagram")}
      {text("address")}
      <Input name="lat" label={t("admin.field.lat")} inputMode="decimal" defaultValue={company.lat} />
      <Input name="lng" label={t("admin.field.lng")} inputMode="decimal" defaultValue={company.lng} />
      <Select name="status" label={t("admin.field.status")} defaultValue={company.status}>
        {statuses.map((s) => (
          <option key={s} value={s}>
            {t(`admin.status.${s}`)}
          </option>
        ))}
      </Select>
      <Input
        name="lastCheckedAt"
        type="date"
        label={t("admin.field.lastCheckedAt")}
        defaultValue={company.lastCheckedAt ?? ""}
      />
      <p className={`${HINT} sm:col-span-2`}>{t("admin.details.claimedHint")}</p>
    </div>
  );
}

function PriceFields({
  prefix,
  price,
  source,
  today,
}: {
  prefix: string;
  price: CompanyDetail["prices"][number] | undefined;
  /** Offered as the source of a new price. */
  source: string;
  today: LocalDate;
}) {
  return (
    <>
      <Input
        name={`${prefix}.price`}
        label={t("admin.offer.price")}
        inputMode="decimal"
        defaultValue={euros(price?.amount)}
      />
      <Input name={`${prefix}.source`} label={t("admin.offer.priceSource")} defaultValue={price?.sourceUrl ?? source} />
      <Input
        name={`${prefix}.checked`}
        type="date"
        label={t("admin.offer.priceChecked")}
        defaultValue={price?.checkedAt ?? today}
      />
      <Input name={`${prefix}.note`} label={t("admin.offer.priceNote")} defaultValue={price?.note ?? ""} />
    </>
  );
}

export function OfferFields({ detail, today }: { detail: CompanyDetail; today: LocalDate }) {
  const { company, products, prices, areas, delivery } = detail;
  const source = company.website ?? "";
  const priceOf = (productId: string | null) => prices.find((p) => p.productId === productId);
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

  return (
    <>
      <input type="hidden" name="products" value={rows.length} />
      {rows.map((product, i) => {
        const prefix = `product.${i}`;
        return (
          <fieldset key={product?.id ?? prefix} className={`${GRID} rounded border border-zinc-500/30 p-3`}>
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
            <Checkbox
              name={`${prefix}.active`}
              label={t("admin.offer.active")}
              defaultChecked={product?.active ?? true}
            />
            <PriceFields
              prefix={prefix}
              price={product && priceOf(product.id)}
              source={source}
              today={today}
            />
          </fieldset>
        );
      })}
      <p className={HINT}>{t("admin.offer.inactiveHint")}</p>

      <fieldset className={`${GRID} rounded border border-zinc-500/30 p-3`}>
        <legend className="px-1 text-sm font-medium">{t("admin.offer.companyPrice")}</legend>
        <PriceFields prefix="company" price={priceOf(null)} source={source} today={today} />
      </fieldset>

      <fieldset className="flex flex-col gap-3 rounded border border-zinc-500/30 p-3">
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

      <fieldset className={`${GRID} rounded border border-zinc-500/30 p-3`}>
        <legend className="px-1 text-sm font-medium">{t("admin.offer.delivery")}</legend>
        <Select name="delivery.type" label={t("admin.offer.deliveryType")} defaultValue={delivery?.type ?? ""}>
          <option value="">{t("admin.delivery.unknown")}</option>
          {DELIVERY_TYPES.map((type) => (
            <option key={type} value={type}>
              {t(`admin.delivery.${type}`)}
            </option>
          ))}
        </Select>
        <Input
          name="delivery.amount"
          label={t("admin.offer.amount")}
          inputMode="decimal"
          defaultValue={euros(params.amount)}
        />
        <Input
          name="delivery.perKm"
          label={t("admin.offer.perKm")}
          inputMode="decimal"
          defaultValue={euros(params.perKm)}
        />
        <Input
          name="delivery.freeKm"
          label={t("admin.offer.freeKm")}
          inputMode="decimal"
          defaultValue={params.freeKm ?? ""}
        />
        <Input
          name="delivery.minFee"
          label={t("admin.offer.minFee")}
          inputMode="decimal"
          defaultValue={euros(params.minFee)}
        />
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

export function OutreachFields({ outreach }: { outreach: CompanyDetail["outreach"] }) {
  return (
    <div className={GRID}>
      <Select name="status" label={t("admin.outreach.status")} defaultValue={outreach?.status ?? "not_contacted"}>
        {OUTREACH_STATUSES.map((s) => (
          <option key={s} value={s}>
            {t(`admin.outreach.${s}`)}
          </option>
        ))}
      </Select>
      <Input
        name="lastContactAt"
        type="date"
        label={t("admin.outreach.lastContactAt")}
        defaultValue={outreach?.lastContactAt ?? ""}
      />
      <Input name="channel" label={t("admin.outreach.channel")} defaultValue={outreach?.channel ?? ""} />
      <Checkbox
        name="doNotContact"
        label={t("admin.outreach.doNotContact")}
        defaultChecked={outreach?.doNotContact}
      />
      <Field name="notes" label={t("admin.outreach.notes")} className="sm:col-span-2">
        <textarea name="notes" rows={3} className={INPUT} defaultValue={outreach?.notes ?? ""} />
      </Field>
    </div>
  );
}

export function WithdrawFields() {
  return (
    <div className="flex flex-col gap-1">
      <Checkbox name="confirm" label={t("admin.withdraw.confirm")} />
      <FieldError name="confirm" />
    </div>
  );
}
