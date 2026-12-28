// Minimal entry for the workers test pool; tests import route handlers directly.
export { BookingWorkflow } from "../../src/lib/booking/workflow";

export default {
  fetch: () => new Response("test worker"),
} satisfies ExportedHandler;
