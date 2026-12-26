import type { EmailTransport } from "./types";

/**
 * Cloudflare Email Service transport. The only file that touches the `send_email` binding.
 * Uses the structured `send({ from, to, subject, text, html })` API (no hand-built MIME).
 */
export function createCloudflareTransport(binding: SendEmail): EmailTransport {
  return {
    async send(message) {
      const result = await binding.send({
        from: message.from,
        to: message.to,
        subject: message.subject,
        text: message.text,
        ...(message.html !== undefined && { html: message.html }),
        ...(message.replyTo !== undefined && { replyTo: message.replyTo }),
      });
      return { messageId: result.messageId };
    },
  };
}
