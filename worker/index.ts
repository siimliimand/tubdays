/** The Worker entry: vinext serves the site, and the cron trigger in `wrangler.jsonc` runs the daily jobs. */
import site from "vinext/server/fetch-handler";
import { DAILY_JOBS, runDailyJobs } from "./jobs";

export default {
  fetch: (request, env, ctx) => site.fetch(request, env, ctx),
  async scheduled(controller, env) {
    await runDailyJobs(DAILY_JOBS, { env, now: new Date(controller.scheduledTime) });
  },
} satisfies ExportedHandler<Cloudflare.Env>;
