import Link from "next/link";
import { AvailabilityLabel } from "@/components/calendar/AvailabilityLabel";
import { CardTotal } from "@/components/estimate/CardTotal";
import type { Availability } from "@/lib/calendar/types";
import type { CardEstimate } from "@/lib/estimate";
import { message } from "@/lib/directory/format";
import type { DirectoryCompany } from "@/lib/directory/types";
import type { PriceDisplay } from "@/lib/pricing";
import { PATHS } from "@/lib/seo/url";
import { DataBadge } from "./DataBadge";
import { PriceText } from "./PriceText";

export interface CompanyCardProps {
  company: DirectoryCompany;
  price: PriceDisplay;
  distanceKm?: number;
  covered?: boolean;
  /** Only when the visitor chose dates. */
  availability?: Availability;
  /** Only for companies with confirmed prices. */
  estimate?: CardEstimate;
}

/** One company in any list. Every company gets the same card. */
export function CompanyCard({ company, price, distanceKm, covered, availability, estimate }: CompanyCardProps) {
  const types = [...new Set(company.products.map((product) => product.type))];
  const facts = [
    distanceKm !== undefined && message("directory.card.distance", { km: Math.round(distanceKm) }),
    covered !== undefined && message(covered ? "directory.card.covered" : "directory.card.notCovered"),
    company.selfPickup && message("directory.card.selfPickup"),
  ].filter(Boolean);

  return (
    <article className="flex flex-col gap-2 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
      {company.photo && (
        // eslint-disable-next-line @next/next/no-img-element -- resized on upload
        <img
          src={company.photo}
          alt={message("photo.alt.card", { name: company.name })}
          loading="lazy"
          className="aspect-[4/3] w-full rounded object-cover"
        />
      )}
      <h3 className="text-lg font-semibold">
        <Link href={estimate?.href ?? PATHS.company(company.slug)} className="underline-offset-4 hover:underline">
          {company.name}
        </Link>
      </h3>
      <DataBadge verified={company.verified} lastCheckedAt={company.lastCheckedAt} />
      {facts.length > 0 && <p className="text-sm">{facts.join(" · ")}</p>}
      {types.length > 0 && (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {types.map((type) => message(`directory.product.${type}`)).join(", ")}
        </p>
      )}
      <PriceText price={price} />
      {estimate && <CardTotal estimate={estimate} />}
      {availability && <AvailabilityLabel value={availability} />}
    </article>
  );
}
