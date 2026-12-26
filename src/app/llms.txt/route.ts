import { getDirectoryCompanies } from "@/lib/directory";
import { llmsTxt } from "@/lib/directory/crawl";

export async function GET() {
  return new Response(llmsTxt(await getDirectoryCompanies()), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
