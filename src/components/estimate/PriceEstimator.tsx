/** The price calculator of a company page, for a company with fresh confirmed prices. */
import { Suspense } from "react";
import { getDirectoryCompany } from "@/lib/directory";
import { estonianDate } from "@/lib/directory/today";
import { freshRates } from "@/lib/estimate/calculate";
import { Calculator } from "./Calculator";

export async function PriceEstimator({ slug }: { slug: string }) {
  const company = await getDirectoryCompany(slug);
  const today = estonianDate();
  if (!company || !freshRates(company, today).length) return null;

  return (
    // The calculator reads the URL, which the cached page doesn't know.
    <Suspense>
      <Calculator
        slug={slug}
        today={today}
        selfPickup={company.selfPickup}
        extras={company.pricing!.extras}
      />
    </Suspense>
  );
}
