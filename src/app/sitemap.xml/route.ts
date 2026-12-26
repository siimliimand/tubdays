import { getDirectoryCompanies } from "@/lib/directory";
import { sitemapXml } from "@/lib/directory/crawl";
import { estonianDate } from "@/lib/directory/today";

export async function GET() {
  const companies = await getDirectoryCompanies();
  return new Response(sitemapXml(companies, estonianDate()), {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
}
