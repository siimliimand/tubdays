import { createDb } from "@/lib/db/client";
import { getBinding } from "@/lib/env";
import { addCounts } from "@/lib/metrics/store";
import { handleMetricsRequest } from "./handler";

export async function POST(request: Request) {
  return handleMetricsRequest(request, {
    limiter: getBinding("METRICS_RATE_LIMIT"),
    record: (counts) => addCounts(createDb(getBinding("DB")), counts, new Date()),
  });
}
