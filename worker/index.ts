/** The Worker entry: vinext serves the site, and the cron trigger in `wrangler.jsonc` run the jobs. */
import site from "vinext/server/fetch-handler";
import { jobsFor, runDailyJobs } from "./jobs";

export { BookingWorkflow } from "../src/lib/booking/workflow";

export default {
  fetch: (request, env, ctx) => site.fetch(request, env, ctx),
  async scheduled(controller, env) {
    await runDailyJobs(jobsFor(controller.cron), { env, now: new Date(controller.scheduledTime) });
  },
} satisfies ExportedHandler<Cloudflare.Env>;
