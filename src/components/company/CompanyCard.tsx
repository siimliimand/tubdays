import Link from "next/link";
import { AvailabilityLabel } from "@/components/calendar/AvailabilityLabel";
import { TotalDetails } from "@/components/estimate/TotalDetails";
import type { Availability } from "@/lib/calendar/types";
import { formatDate, formatEuro, message } from "@/lib/directory/format";
import type { DirectoryCompany } from "@/lib/directory/types";
import type { CardEstimate } from "@/lib/estimate";
import type { PriceDisplay } from "@/lib/pricing";
import { PATHS } from "@/lib/seo/url";
import { cardId } from "./card-id";
import { CompanyPicture } from "./CompanyPicture";
import { priceSource } from "./PriceText";

export interface CompanyCardProps {
  company: DirectoryCompany;
  price: PriceDisplay;
  distanceKm?: number;
  covered?: boolean;
  /** Only when the visitor chose dates. */
  availability?: Availability;
  /** Only for companies with confirmed prices. */
  estimate?: CardEstimate;
  /** The company's page with the visitor's dates and place. */
  href?: string;
}

/** One company in any list. Every company gets the same card. */
export function CompanyCard({ company, price, distanceKm, covered, availability, estimate, href }: CompanyCardProps) {
  const types = [...new Set(company.products.map((product) => product.type))];
  const capacity = Math.max(0, ...company.products.map((product) => product.capacityPersons ?? 0));
  const products = [
    ...types.map((type) => message(`directory.product.${type}`)),
    capacity > 0 && message("directory.company.capacity", { count: capacity }),
  ].filter(Boolean);
  const facts = [
    distanceKm !== undefined && message("directory.card.distance", { km: Math.round(distanceKm) }),
    covered !== undefined && message(covered ? "directory.card.covered" : "directory.card.notCovered"),
    company.selfPickup && message("directory.card.selfPickup"),
  ].filter(Boolean);
  const source = priceSource(price) ?? (company.lastCheckedAt && message("directory.checked", { date: formatDate(company.lastCheckedAt) }));
  const total = estimate?.result.ok ? estimate.result.quote.total : undefined;

  return (
    <article id={cardId(company.slug)} className="relative flex scroll-mt-4 flex-col gap-2 border-t border-line py-4">
      <div className="flex items-start gap-3 sm:gap-4">
        <CompanyPicture company={company} className="size-17 shrink-0 sm:size-22" />
        <div className="min-w-0 flex-1">
          <h3 className="text-lg/6 font-semibold">
            {/* The link covers the whole card. */}
            <Link
              href={href ?? PATHS.company(company.slug)}
              className="text-ink underline-offset-4 after:absolute after:inset-0 hover:underline"
            >
              {company.name}
            </Link>
          </h3>
          {products.length > 0 && <p className="text-sm text-muted">{products.join(", ")}</p>}
          {availability && <AvailabilityLabel value={availability} />}
          {facts.length > 0 && <p className="text-sm text-muted">{facts.join(" · ")}</p>}
        </div>
        <div className="max-w-28 shrink-0 text-right">
          <p className="text-lg/6 font-bold">
            {total !== undefined
              ? formatEuro(total)
              : price.kind === "from"
                ? message("directory.price.from", { price: formatEuro(price.amount) })
                : message("directory.price.ask")}
          </p>
          {total !== undefined && <p className="text-xs text-muted">{message(`estimate.card.${estimate!.mode}`)}</p>}
        </div>
      </div>
      {estimate && <TotalDetails estimate={estimate} />}
      <p className="text-xs text-muted">
        <span className={company.verified ? "font-semibold text-free-ink" : undefined}>
          {message(company.verified ? "directory.badge.verified" : "directory.badge.public")}
        </span>
        {source && ` · ${source}`}
      </p>
    </article>
  );
}
