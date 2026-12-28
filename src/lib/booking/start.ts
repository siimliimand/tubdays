/** Starts the Workflow of a booking. Without it the daily job still corrects the status. */
export async function startWorkflow(env: Cloudflare.Env, id: string): Promise<void> {
  try {
    await env.BOOKING_WORKFLOW.create({ id, params: { id } });
  } catch (error) {
    console.error(`Booking ${id}: workflow not started`, error instanceof Error ? error.name : typeof error);
  }
}
