// Minimal entry for the workers test pool; tests import route handlers directly.
export default {
  fetch: () => new Response("test worker"),
} satisfies ExportedHandler;
