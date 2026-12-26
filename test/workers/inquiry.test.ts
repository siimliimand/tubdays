import { env } from "cloudflare:workers";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { company, inquiry, outreach, product, referralEvent } from "@/lib/db/schema";
import { sendEmail, type SendEmailInput } from "@/lib/email";
import { findInquiryCompany } from "@/lib/inquiry/company";
import { submitInquiry } from "@/lib/inquiry/submit";
import { db, form, migrate, reset, row } from "./admin-helpers";

vi.mock("@/lib/email", () => ({ sendEmail: vi.fn() }));

const send = vi.mocked(sendEmail);
const vars = env as unknown as Record<string, string | undefined>;
const now = new Date("2027-06-01T09:00:00Z");

const mails = () => send.mock.calls.map(([mail]) => mail);
const stored = () => db.select().from(inquiry);
const events = () => db.select().from(referralEvent);

beforeAll(migrate);
beforeEach(async () => {
  await reset();
  await db.insert(company).values([
    row("acme", { name: "Acme", email: "info@acme.example", phone: "+372 5000 0001" }),
    row("phone-only", { phone: "+372 5000 0002" }),
    row("blank", { email: "" }),
    row("objected", { email: "info@objected.example" }),
    row("asked", { email: "info@asked.example" }),
    row("hidden", { email: "info@hidden.example", status: "hidden" }),
    row("removed", { email: "info@removed.example", status: "removed" }),
  ]);
  await db.insert(outreach).values([
    { companyId: "objected", doNotContact: true },
    { companyId: "asked", status: "emailed" },
  ]);
  vars.ENVIRONMENT = "production";
  vars.TURNSTILE_SECRET_KEY = "secret";
  send.mockReset().mockResolvedValue({ ok: true, messageId: "id" });
  // Cloudflare's answer to the robot check: only the token "good" passes.
  vi.stubGlobal("fetch", async (_url: string, init: { body: FormData }) =>
    Response.json({ success: init.body.get("response") === "good" }),
  );
});
afterEach(() => {
  vars.ENVIRONMENT = "test";
  delete vars.TURNSTILE_SECRET_KEY;
  delete vars.EMAIL_TEST_RECIPIENT;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

let nextIp = 0;
/** Each submission has its own address unless given one, so the rate limit doesn't add up. */
function submit(fields: Record<string, string> = {}, ip = `10.1.0.${++nextIp}`) {
  return submitInquiry(
    form({
      slug: "acme",
      dateFrom: "2027-06-12",
      dateTo: "2027-06-13",
      place: "Tartu",
      message: "Vaata https://spam.example/x",
      name: "Mari Maasikas",
      email: "mari@example.com",
      consent: "on",
      "cf-turnstile-response": "good",
      ...fields,
    }),
    ip,
    now,
  );
}

describe("submitInquiry", () => {
  it("stores the inquiry, emails both sides and counts it once", async () => {
    expect(await submit()).toEqual({ result: "sent" });

    expect(await stored()).toMatchObject([
      {
        companyId: "acme",
        dateFrom: "2027-06-12",
        dateTo: "2027-06-13",
        place: "Tartu",
        productType: null,
        name: "Mari Maasikas",
        email: "mari@example.com",
        status: "sent",
        createdAt: now.toISOString(),
      },
    ]);
    const [toCompany, toCustomer] = mails();
    expect(mails()).toHaveLength(2);
    expect(toCompany).toMatchObject({ to: "info@acme.example", replyTo: "mari@example.com", tag: "inquiry" });
    expect(toCompany.text).toContain("https://spam.example/x");
    expect(toCompany.text).toContain("https://tubdays.com/rendifirma/acme");
    expect(toCustomer).toMatchObject({ to: "mari@example.com", tag: "inquiry-confirmation" });
    expect(toCustomer.replyTo).toBeUndefined();
    expect(toCustomer.text).not.toContain("spam.example");
    expect(await events()).toEqual([
      {
        companyId: "acme",
        type: "inquiry",
        page: "/rendifirma/acme",
        channel: "portal",
        createdAt: now.toISOString(),
      },
    ]);
  });

  it("keeps a rejected inquiry as failed, without an event or confirmation", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    send.mockRejectedValue(new Error("rejected: info@acme.example"));

    expect(await submit()).toEqual({ result: "failed" });
    expect(await stored()).toMatchObject([{ status: "failed" }]);
    expect(send).toHaveBeenCalledOnce();
    expect(await events()).toEqual([]);
    const [{ id }] = await stored();
    expect(log.mock.calls.flat().join(" ")).toContain(id);
    expect(log.mock.calls.flat().join(" ")).not.toMatch(/mari|acme|Tartu/i);
  });

  it("still says sent when only the confirmation fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    send.mockImplementation(async ({ tag }: SendEmailInput) => {
      if (tag === "inquiry-confirmation") throw new Error("no");
      return { ok: true, messageId: "id" };
    });

    expect(await submit()).toEqual({ result: "sent" });
    expect(await stored()).toMatchObject([{ status: "sent" }]);
    expect(await events()).toHaveLength(1);
  });

  it("sends both emails to the test recipient on staging", async () => {
    vars.ENVIRONMENT = "staging";
    vars.EMAIL_TEST_RECIPIENT = "test@tubdays.example";

    expect(await submit()).toEqual({ result: "sent" });
    expect(mails().map((mail) => mail.to)).toEqual(["test@tubdays.example", "test@tubdays.example"]);
  });

  it("sends nothing on staging without a test recipient", async () => {
    vars.ENVIRONMENT = "staging";

    expect(await submit()).toEqual({ result: "suppressed" });
    expect(await stored()).toMatchObject([{ status: "suppressed" }]);
    expect(send).not.toHaveBeenCalled();
    expect(await events()).toEqual([]);
  });

  it.each(["phone-only", "blank", "objected", "hidden", "removed", "nobody"])(
    "rejects a direct request for %s",
    async (slug) => {
      expect(await submit({ slug })).toEqual({ error: "Sellele ettevõttele ei saa praegu päringut saata." });
      expect(await stored()).toEqual([]);
      expect(send).not.toHaveBeenCalled();
    },
  );

  it("shows errors at the fields and stores nothing", async () => {
    const state = await submit({ email: "mari", consent: "" });
    expect(Object.keys(state.errors!).sort()).toEqual(["consent", "email"]);
    expect(await stored()).toEqual([]);
    expect(send).not.toHaveBeenCalled();
  });

  it.each(["", "forged"])("rejects the robot check token %j", async (token) => {
    expect((await submit({ "cf-turnstile-response": token })).error).toMatch(/Robotikontroll/);
    expect(await stored()).toEqual([]);
    expect(send).not.toHaveBeenCalled();
  });

  it("rejects a sixth submission from one address within a minute", async () => {
    for (let i = 0; i < 5; i++) expect(await submit({}, "10.9.9.9")).toEqual({ result: "sent" });
    expect(await submit({}, "10.9.9.9")).toEqual({ error: "Liiga palju päringuid. Proovi minuti pärast uuesti." });
    expect(await stored()).toHaveLength(5);
    expect(send).toHaveBeenCalledTimes(10);
  });
});

describe("findInquiryCompany", () => {
  it("gives the active product types, each once", async () => {
    await db.insert(product).values([
      { companyId: "acme", type: "wood_tub", name: "A" },
      { companyId: "acme", type: "wood_tub", name: "B" },
      { companyId: "acme", type: "sauna", name: "C", active: false },
    ]);
    expect(await findInquiryCompany(db, "acme")).toEqual({
      id: "acme",
      name: "Acme",
      email: "info@acme.example",
      hasPhone: true,
      productTypes: ["wood_tub"],
    });
  });

  it("accepts a company that was contacted and did not object", async () => {
    expect(await findInquiryCompany(db, "asked")).toMatchObject({ id: "asked", hasPhone: false });
  });
});
