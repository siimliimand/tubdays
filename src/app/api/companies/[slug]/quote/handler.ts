/**
 * `GET /api/companies/<slug>/quote?from&to&mode&lat&lng&mk&extra=<id>:<quantity>`: estimated totals
 * from a company's confirmed prices. `from` and `to` are the first and last rental day. Nothing is stored.
 */
import type { ProductType } from "@/lib/db/validation";
import type { DirectoryCompany } from "@/lib/directory/types";
import { estimateProducts, freshRates, MAX_RENTAL_DAYS } from "@/lib/estimate/calculate";
import { lineLabel, reasonText } from "@/lib/estimate/format";
import { t, type MessageKey } from "@/lib/i18n";
import { diffDays, isLocalDate } from "@/lib/pricing/dates";
import type { ExtraSelection, LocalDate } from "@/lib/pricing/types";
import { parseSearchParams } from "@/lib/search/params";

export interface QuoteProduct {
  type: ProductType;
  name: string;
  /** The "from" price in cents. */
  from: number;
  total?: number;
  lines?: { label: string; total: number }[];
  /** Why there is no total. */
  reason?: string;
}

export type QuoteBody =
  | { ok: true; days: number; distanceKm?: number; products: QuoteProduct[] }
  | { ok: false; message: string };

function json(body: QuoteBody, status = 200): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

const fail = (key: MessageKey, status = 400) => json({ ok: false, message: t(key) }, status);

/** `id` or `id:quantity` of the company's own extras, each once. */
function parseExtras(values: string[], company: DirectoryCompany): ExtraSelection[] | null {
  const own = new Set(company.pricing!.extras.map((extra) => extra.id));
  const selected: ExtraSelection[] = [];
  for (const value of values) {
    const [, id, quantity] = /^([^:]+)(?::(\d{1,4}))?$/.exec(value) ?? [];
    const units = quantity === undefined ? 1 : Number(quantity);
    // Deleted as it is used, so a repeated id is refused too.
    if (!own.delete(id) || units < 1 || units > 1000) return null;
    selected.push({ id, quantity: units });
  }
  return selected;
}

export function handleQuoteRequest(request: Request, company: DirectoryCompany | null, now: LocalDate): Response {
  if (!company || !freshRates(company, now).length) return fail("estimate.error.noRates", 404);

  const params = new URL(request.url).searchParams;
  const from = params.get("from") ?? "";
  const to = params.get("to") || from;
  if (!isLocalDate(from) || !isLocalDate(to) || to < from) return fail("estimate.error.dates");
  if (from < now) return fail("estimate.error.past");
  if (diffDays(from, to) >= MAX_RENTAL_DAYS) return fail("estimate.reason.TOO_LONG");

  const mode = params.get("mode");
  if (mode !== "delivery" && mode !== "pickup") return fail("estimate.error.request");

  const { point } = parseSearchParams(params);
  if (!point && (params.has("lat") || params.has("lng"))) return fail("estimate.error.place");

  const extras = parseExtras(params.getAll("extra"), company);
  if (!extras) return fail("estimate.error.extra");

  let days = 0;
  let distanceKm: number | undefined;
  const products = estimateProducts(company, { from, to, mode, point, extras }, now).map(
    ({ type, name, from: lowest, result }): QuoteProduct => {
      if (!result.ok) return { type, name, from: lowest, reason: reasonText(result.reason, result.requiredDays) };
      ({ days, distanceKm } = result);
      const lines = result.quote.lines.map((line) => ({ label: lineLabel(line), total: line.total }));
      return { type, name, from: lowest, total: result.quote.total, lines };
    },
  );
  return json({ ok: true, days, distanceKm, products });
}
