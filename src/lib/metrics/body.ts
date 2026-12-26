/**
 * What `POST /api/metrics` accepts, and the counters one body adds to. Nothing here can name a visitor, company,
 * place or searched date: the schema refuses unknown fields.
 */
import { z } from "zod";
import type { Availability } from "../calendar/types";

/** The most results of one kind that a single search can add. */
export const SHOWN_CAP = 200;

const AVAILABILITY = ["free", "booked", "unknown"] as const satisfies readonly Availability[];

const count = z
  .int()
  .min(0)
  .transform((n) => Math.min(n, SHOWN_CAP));

const searchSchema = z
  .strictObject({
    kind: z.literal("search"),
    dated: z.boolean(),
    located: z.boolean(),
    shown: z.strictObject({ free: count, booked: count, unknown: count }).optional(),
  })
  // Without a date or a place it is not a search, and without a date there is no availability to count.
  .refine(({ dated, located }) => dated || located)
  .refine(({ dated, shown }) => dated || shown === undefined);

const clickSchema = z.strictObject({ kind: z.literal("click"), availability: z.enum(AVAILABILITY) });

export const metricsBodySchema = z.discriminatedUnion("kind", [searchSchema, clickSchema]);

export type MetricsBody = z.input<typeof metricsBodySchema>;
export type ParsedMetricsBody = z.output<typeof metricsBodySchema>;

export const SEARCH_DIMENSIONS = ["dated/located", "dated/anywhere", "undated/located"] as const;
export type SearchDimension = (typeof SEARCH_DIMENSIONS)[number];

export type Increment =
  | { metric: "search"; dimension: SearchDimension; count: number }
  | { metric: "result_shown" | "result_click"; dimension: Availability; count: number };

export function increments(body: ParsedMetricsBody): Increment[] {
  if (body.kind === "click") return [{ metric: "result_click", dimension: body.availability, count: 1 }];
  const dimension = `${body.dated ? "dated" : "undated"}/${body.located ? "located" : "anywhere"}` as SearchDimension;
  const shown = AVAILABILITY.flatMap((availability): Increment[] => {
    const n = body.shown?.[availability] ?? 0;
    return n > 0 ? [{ metric: "result_shown", dimension: availability, count: n }] : [];
  });
  return [{ metric: "search", dimension, count: 1 }, ...shown];
}
