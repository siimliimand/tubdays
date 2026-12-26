/**
 * `POST /api/metrics`: counts a search or a click on a result, sent by `SearchMetrics`. Only the sums are kept; the
 * IP address is the limiter's key and the user agent is looked at, and neither is stored or logged.
 */
import { increments, metricsBodySchema, type Increment } from "@/lib/metrics/body";
import { isCrawler } from "@/lib/referral/crawler";

/** A real body is well under this. */
const MAX_BODY_LENGTH = 500;

export interface MetricsDeps {
  limiter: RateLimit;
  record(increments: Increment[]): Promise<void>;
}

const answer = (status: number, headers?: Record<string, string>) =>
  new Response(null, { status, headers: { "Cache-Control": "no-store", ...headers } });

async function readBody(request: Request): Promise<unknown> {
  const text = await request.text().catch(() => "");
  if (text.length > MAX_BODY_LENGTH) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

export async function handleMetricsRequest(request: Request, { limiter, record }: MetricsDeps): Promise<Response> {
  if (request.headers.get("origin") !== new URL(request.url).origin) return answer(403);
  const { success } = await limiter.limit({ key: request.headers.get("cf-connecting-ip") ?? "unknown" });
  if (!success) return answer(429, { "Retry-After": "60" });

  const body = metricsBodySchema.safeParse(await readBody(request));
  if (!body.success) return answer(400);
  if (isCrawler(request.headers.get("user-agent"))) return answer(204);

  try {
    await record(increments(body.data));
  } catch (error) {
    console.error("Metrics not recorded", error);
  }
  return answer(204);
}
