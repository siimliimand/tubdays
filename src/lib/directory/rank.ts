/**
 * "Best match", the default order everywhere. Published on /kuidas-jarjestame: change both together.
 * It must never look at which company it is ranking; the slug only settles exact ties.
 */
import { coverage, type CustomerPoint } from "@/lib/geo";
import type { DirectoryCompany, RankedCompany } from "./types";

/** How much of the page is filled in, 0 to 6. */
export function completeness(company: DirectoryCompany): number {
  const { contacts } = company;
  return [
    Boolean(company.description),
    contacts.phone || contacts.email || contacts.facebook || contacts.instagram,
    contacts.website,
    company.prices.length > 0,
    company.serviceAreas.length > 0,
    company.products.length > 0,
  ].filter(Boolean).length;
}

function compare(a: RankedCompany, b: RankedCompany): number {
  return (
    Number(b.covered ?? false) - Number(a.covered ?? false) ||
    (a.distanceKm ?? 0) - (b.distanceKm ?? 0) ||
    Number(b.company.verified) - Number(a.company.verified) ||
    completeness(b.company) - completeness(a.company) ||
    Number(b.company.availabilityKnown) - Number(a.company.availabilityKnown) ||
    (a.company.slug < b.company.slug ? -1 : a.company.slug > b.company.slug ? 1 : 0)
  );
}

export function rankCompanies(companies: DirectoryCompany[], point?: CustomerPoint): RankedCompany[] {
  return companies
    .map((company): RankedCompany => (point ? { company, ...coverage(point, company) } : { company }))
    .sort(compare);
}
