import type { EmailTransport } from "./types";

/** Local development transport: prints the message and does not deliver it. */
export function createConsoleTransport(log: (line: string) => void = console.log): EmailTransport {
  return {
    async send(message) {
      const messageId = `console-${crypto.randomUUID()}`;
      log(
        [
          `[email:${message.tag}] (not delivered) ${messageId}`,
          `From: ${message.from}`,
          `To: ${message.to}`,
          ...(message.replyTo ? [`Reply-To: ${message.replyTo}`] : []),
          `Subject: ${message.subject}`,
          "",
          message.text,
        ].join("\n"),
      );
      return { messageId };
    },
  };
}
