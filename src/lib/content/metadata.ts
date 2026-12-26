import type { Metadata } from "next";
import { PRODUCT_TEXTS } from "@/content/products";
import { SITE, toMetadata } from "@/lib/directory/site";
import type { DirectoryCompany } from "@/lib/directory/types";
import { pageMeta } from "@/lib/seo/meta";
import { PATHS } from "@/lib/seo/url";
import { companiesOffering, type ProductPageKey } from "./products";

export interface ContentPage {
  path: string;
  title: string;
  description: string;
}

/** `indexable: false` for pages that are too thin or not yet approved. */
export function contentMetadata({ path, title, description }: ContentPage, indexable = true): Metadata {
  const meta = pageMeta("legal", { path, title, description }, SITE);
  return toMetadata(indexable ? meta : { ...meta, robots: "noindex, follow" });
}

export function productMetadata(page: ProductPageKey, companies: DirectoryCompany[]): Metadata {
  const { heading, description } = PRODUCT_TEXTS[page];
  return contentMetadata(
    { path: PATHS[page], title: heading, description },
    companiesOffering(companies, page).length > 0,
  );
}
