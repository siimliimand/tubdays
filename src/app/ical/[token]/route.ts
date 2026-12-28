import { appOrigin } from "@/lib/account/mail";
import { exportEvents } from "@/lib/calendar-export/events";
import { findExport, markFetched } from "@/lib/calendar-export/links";
import { writeCalendar } from "@/lib/calendar-export/write";
import { createDb } from "@/lib/db/client";
import { getBinding, getEnv } from "@/lib/env";

/** 32 random bytes in base64url, as `randomToken` writes them. */
const FILE = /^([A-Za-z0-9_-]{43})\.ics$/;

const NO_STORE = { "Cache-Control": "private, no-store" };

const answer = (status: number, text: string) => new Response(text, { status, headers: NO_STORE });

/**
 * `GET /ical/<token>.ics`: the file a calendar app subscribes to. The address is the only secret, so
 * it is never logged. HEAD is answered by this handler too.
 */
export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  // The metrics limiter, with keys of its own: 30 a minute for each address.
  const client = request.headers.get("cf-connecting-ip") ?? "unknown";
  if (!(await getBinding("METRICS_RATE_LIMIT").limit({ key: `ical:${client}` })).success) {
    return answer(429, "Too many requests");
  }

  const token = FILE.exec((await params).token)?.[1];
  const db = createDb(getBinding("DB"));
  const link = token ? await findExport(db, token) : null;
  if (!link) return answer(404, "Not found");

  const now = new Date();
  const origin = appOrigin(getEnv().ENVIRONMENT, request.headers.get("host"));
  const body = writeCalendar(await exportEvents(db, link, origin, now), { name: link.companyName, now });
  await markFetched(db, link.id, now);

  return new Response(body, {
    headers: {
      ...NO_STORE,
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="tubdays.ics"',
    },
  });
}
