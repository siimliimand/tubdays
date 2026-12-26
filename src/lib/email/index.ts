import { getEnv } from "../env";
import { createCloudflareTransport } from "./cloudflare";
import { createConsoleTransport } from "./console";
import {
  EmailSendError,
  EmailValidationError,
  type EmailTransport,
  type SendEmailInput,
  type SendEmailResult,
} from "./types";

export { EmailSendError, EmailValidationError } from "./types";
export type { SendEmailInput, SendEmailResult } from "./types";

/** Transactional sender on a dedicated subdomain. Overridden by the `EMAIL_FROM` var. */
export const DEFAULT_SENDER = "noreply@mail.example.invalid";

export interface EmailEnv {
  EMAIL?: SendEmail;
  EMAIL_FROM?: string;
  /** Sender of invitations and statistics, on a subdomain of its own. */
  OUTREACH_FROM?: string;
}

/** Picks the Cloudflare transport when the `EMAIL` binding exists, otherwise the console transport. */
export function selectTransport(env: EmailEnv): EmailTransport {
  return env.EMAIL ? createCloudflareTransport(env.EMAIL) : createConsoleTransport();
}

/** Builds a `sendEmail` function for the given env (and optional transport override). Exposed for tests. */
export function createSender(env: EmailEnv, transport: EmailTransport = selectTransport(env)) {
  const from = env.EMAIL_FROM || DEFAULT_SENDER;

  return async function send(input: SendEmailInput): Promise<SendEmailResult> {
    if (typeof input.text !== "string" || input.text.trim() === "") {
      throw new EmailValidationError(`Email "${input.tag}" requires a non-empty plain-text body`);
    }
    if (input.from !== undefined && (!input.from || input.from !== env.OUTREACH_FROM)) {
      throw new EmailValidationError(`Email "${input.tag}" asks for a sender that is not configured`);
    }
    try {
      const { messageId } = await transport.send({ ...input, from: input.from ?? from });
      return { ok: true, messageId };
    } catch (error) {
      throw new EmailSendError(describe(error), input.tag, { cause: error });
    }
  };
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Sends a transactional email. Throws {@link EmailValidationError} or {@link EmailSendError}. */
export function sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
  return createSender(getEnv() as EmailEnv)(input);
}
