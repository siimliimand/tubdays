import type { Metadata } from "next";
import { ProductPage } from "@/components/content/ProductPage";
import { productMetadata } from "@/lib/content/metadata";
import { getDirectoryCompanies } from "@/lib/directory";
import { estonianDate } from "@/lib/directory/today";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  return productMetadata("mobileSauna", await getDirectoryCompanies());
}

export default async function MobileSaunaPage() {
  return <ProductPage page="mobileSauna" companies={await getDirectoryCompanies()} now={estonianDate()} />;
}
