import { getDirectoryCompany } from "@/lib/directory";
import { estonianDate } from "@/lib/directory/today";
import { handleQuoteRequest } from "./handler";

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const company = await getDirectoryCompany((await params).slug);
  return handleQuoteRequest(request, company, estonianDate());
}
