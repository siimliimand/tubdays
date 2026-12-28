/**
 * One instance per booking, its id the booking's. The payload is only the id: instance state is kept
 * by Cloudflare, so no customer data goes into it. Stub until the steps are built.
 */
import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep } from "cloudflare:workers";

export interface BookingParams {
  id: string;
}

export class BookingWorkflow extends WorkflowEntrypoint<Cloudflare.Env, BookingParams> {
  async run(event: WorkflowEvent<BookingParams>, step: WorkflowStep): Promise<void> {
    void event;
    void step;
  }
}
