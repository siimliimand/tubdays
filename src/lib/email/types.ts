export interface SendEmailInput {
  to: string;
  subject: string;
  /** Plain-text body. Required on every email. */
  text: string;
  html?: string;
  replyTo?: string;
  /** Another sender than the default. Only the configured `OUTREACH_FROM` is accepted. */
  from?: string;
  /** Identifies the kind of email (e.g. "booking-confirmation") in logs and errors. */
  tag: string;
}

export interface SendEmailResult {
  ok: true;
  messageId: string;
}

/** A message ready to hand to a transport: validated, with the sender resolved. */
export interface OutgoingEmail extends SendEmailInput {
  from: string;
}

export interface EmailTransport {
  send(message: OutgoingEmail): Promise<{ messageId: string }>;
}

/** Thrown before any provider call when the input is invalid (e.g. missing `text`). */
export class EmailValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EmailValidationError";
  }
}

/** Thrown when the provider rejects the message. Callers (e.g. queue consumers) may retry. */
export class EmailSendError extends Error {
  readonly reason: string;
  readonly tag: string;

  constructor(reason: string, tag: string, options?: { cause?: unknown }) {
    super(`Email "${tag}" failed: ${reason}`, options);
    this.name = "EmailSendError";
    this.reason = reason;
    this.tag = tag;
  }
}
