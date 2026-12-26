/**
 * Search engines, AI fetchers, link previews, monitors and scripts. In-app browsers (Facebook,
 * Instagram) must not match. `cubot` is a phone maker, not a bot.
 */
const CRAWLER =
  /(?<!cu)bot|crawl|spider|slurp|preview|facebookexternalhit|meta-external|^whatsapp|-user\/|google-inspectiontool|mediapartners-google|headless|lighthouse|monitor|curl\/|wget|python|go-http-client|okhttp|axios|node-fetch/i;

/** A request without a user agent is not a person's browser either. The value is never kept. */
export function isCrawler(userAgent: string | null): boolean {
  return !userAgent || CRAWLER.test(userAgent);
}
