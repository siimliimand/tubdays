/** A price a company entered in its dashboard names the company's page on this portal as its source. */
import { SITE } from "@/lib/directory/site";
import { PATHS } from "@/lib/seo/url";

export const companySource = (slug: string): string => `${SITE.baseUrl}${PATHS.company(slug)}`;

export const isCompanySupplied = (sourceUrl: string): boolean => sourceUrl.startsWith(companySource(""));
