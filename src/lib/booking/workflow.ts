/**
 * One instance per booking, its id the booking's. The payload is only the id, and the steps return only
 * names, times and flags: instance state is kept by Cloudflare, so no customer data goes into it. A
 * lost instance costs a reminder at most: holds end by themselves and the daily job corrects statuses.
 */
import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep } from "cloudflare:workers";
import { createDb } from "../db/client";
import { planSteps, runStep } from "./steps";

export interface BookingParams {
  id: string;
}

export class BookingWorkflow extends WorkflowEntrypoint<Cloudflare.Env, BookingParams> {
  async run(event: WorkflowEvent<BookingParams>, step: WorkflowStep): Promise<void> {
    const { id } = event.payload;
    const plan = await step.do("plan", () => planSteps(createDb(this.env.DB), id));
    for (const { name, at } of plan) {
      // A step that is done is not slept for again; a time already past must not be in the past.
      await step.sleepUntil(`until ${name}`, new Date(Math.max(at, Date.now() + 1000)));
      const over = await step.do(name, () => runStep(createDb(this.env.DB), this.env, id, name, new Date()));
      if (over) return;
    }
  }
}
