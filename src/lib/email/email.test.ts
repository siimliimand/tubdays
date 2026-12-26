import { describe, expect, it, vi } from "vitest";
import { createSender, DEFAULT_SENDER, selectTransport } from "./index";
import { EmailSendError, EmailValidationError, type EmailTransport } from "./types";

const input = { to: "a@example.com", subject: "Hi", text: "Hello", tag: "test" };

describe("validation", () => {
  it.each([undefined, "", "   "])("rejects text=%j before calling the provider", async (text) => {
    const transport: EmailTransport = { send: vi.fn() };
    const send = createSender({}, transport);
    await expect(send({ ...input, text: text as string })).rejects.toBeInstanceOf(EmailValidationError);
    expect(transport.send).not.toHaveBeenCalled();
  });
});

describe("sender", () => {
  const env = { EMAIL_FROM: "noreply@mail.test", OUTREACH_FROM: "noreply@news.test" };
  const sent = () => ({ send: vi.fn().mockResolvedValue({ messageId: "1" }) }) satisfies EmailTransport;

  it.each([
    [undefined, "noreply@mail.test"],
    ["noreply@news.test", "noreply@news.test"],
  ])("sends from=%j as %s", async (from, expected) => {
    const transport = sent();
    await createSender(env, transport)({ ...input, from });
    expect(transport.send).toHaveBeenCalledWith(expect.objectContaining({ from: expected }));
  });

  it.each([
    [env, "someone@elsewhere.test"],
    [env, ""],
    [{ EMAIL_FROM: "noreply@mail.test" }, "noreply@news.test"],
  ])("refuses a sender that is not the outreach one (%#)", async (configured, from) => {
    const transport = sent();
    await expect(createSender(configured, transport)({ ...input, from })).rejects.toBeInstanceOf(EmailValidationError);
    expect(transport.send).not.toHaveBeenCalled();
  });
});

describe("transport selection", () => {
  it("uses the Cloudflare binding when EMAIL is present", async () => {
    const binding = { send: vi.fn().mockResolvedValue({ messageId: "cf-1" }) } as unknown as SendEmail;
    const send = createSender({ EMAIL: binding, EMAIL_FROM: "x@mail.test" });
    await expect(send({ ...input, html: "<p>Hello</p>", replyTo: "r@example.com" })).resolves.toEqual({
      ok: true,
      messageId: "cf-1",
    });
    expect(binding.send).toHaveBeenCalledWith({
      from: "x@mail.test",
      to: "a@example.com",
      subject: "Hi",
      text: "Hello",
      html: "<p>Hello</p>",
      replyTo: "r@example.com",
    });
  });

  it("falls back to the console transport without a binding and prints the message", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const transport = selectTransport({});
    const result = await createSender({}, transport)(input);
    expect(result.ok).toBe(true);
    expect(result.messageId).toMatch(/^console-/);
    expect(log).toHaveBeenCalledOnce();
    expect(String(log.mock.calls[0][0])).toContain(`From: ${DEFAULT_SENDER}`);
    log.mockRestore();
  });
});

describe("error mapping", () => {
  it("wraps provider rejections in EmailSendError with reason and tag", async () => {
    const binding = { send: vi.fn().mockRejectedValue(new Error("E_SENDER_NOT_VERIFIED")) } as unknown as SendEmail;
    const err = await createSender({ EMAIL: binding })(input).catch((e) => e);
    expect(err).toBeInstanceOf(EmailSendError);
    expect(err.reason).toBe("E_SENDER_NOT_VERIFIED");
    expect(err.tag).toBe("test");
  });
});
