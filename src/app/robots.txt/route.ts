import { SITE } from "@/lib/directory/site";
import { buildRobotsTxt } from "@/lib/seo";

export function GET() {
  return new Response(buildRobotsTxt(SITE), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
