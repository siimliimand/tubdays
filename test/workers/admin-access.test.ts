import { env } from "cloudflare:workers";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as actions from "@/app/admin/actions";
import { d1Runner } from "@/lib/admin/runner";
import { loadState } from "@/lib/db/import/run";
import { csv } from "@/lib/db/import/test-csv";
import { company, outreach } from "@/lib/db/schema";
import { db, details, form, migrate, reset, row } from "./admin-helpers";

const mocks = vi.hoisted(() => ({ token: null as string | null, revalidateTag: vi.fn() }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers(mocks.token ? { "cf-access-jwt-assertion": mocks.token } : {}),
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));
vi.mock("next/cache", () => ({ revalidateTag: mocks.revalidateTag }));
// "good" stands for a token that Access signed; anything else goes to the real check.
vi.mock("@/lib/access", async (original) => {
  const real = await original<typeof import("@/lib/access")>();
  return {
    verifyAccessJwt: async (...[token, config]: Parameters<typeof real.verifyAccessJwt>) =>
      token === "good" ? { email: "owner@example.com" } : real.verifyAccessJwt(token, config),
  };
});

beforeAll(migrate);
beforeEach(async () => {
  await reset();
  await db.insert(company).values(row("a"));
  mocks.token = null;
  mocks.revalidateTag.mockClear();
});

const file = new File([csv({ name: "Uus Tünnirent", lat: "59.4" })], "companies.csv");

/** For each action, a submission that would write if it were allowed. */
const submissions: Record<keyof typeof actions, () => FormData> = {
  saveCompanyDetails: () => details({ id: "a" }),
  saveCompanyOffer: () => form({ id: "a", products: "0", radiusKm: "10" }),
  withdrawFromPublic: () => form({ id: "a", status: "hidden", confirm: "on" }),
  saveCompanyOutreach: () => form({ id: "a", status: "called" }),
  importCompanies: () => form({ file, intent: "apply" }),
};
const run = (name: keyof typeof actions) => actions[name]({}, submissions[name]());
const snapshot = async () => ({
  state: await loadState(d1Runner(env.DB)),
  outreach: await db.select().from(outreach),
});

it("has a submission for every action", () => {
  expect(Object.keys(actions).sort()).toEqual(Object.keys(submissions).sort());
});

describe.each(Object.keys(submissions) as (keyof typeof actions)[])("%s", (name) => {
  it.each([null, "forged.token.value"])("does nothing with the token %j", async (token) => {
    mocks.token = token;
    const before = await snapshot();
    await expect(run(name)).rejects.toThrow("NOT_FOUND");
    expect(await snapshot()).toEqual(before);
    expect(mocks.revalidateTag).not.toHaveBeenCalled();
  });

  it("writes and revalidates the directory for the admin", async () => {
    mocks.token = "good";
    const before = await snapshot();
    const result = await run(name);
    expect(result).not.toHaveProperty("errors");
    expect(result).not.toHaveProperty("error");
    expect(await snapshot()).not.toEqual(before);
    expect(mocks.revalidateTag).toHaveBeenCalledExactlyOnceWith("directory", { expire: 0 });
  });
});

describe("what changes nothing does not revalidate", () => {
  beforeEach(() => {
    mocks.token = "good";
  });

  it("a preview", async () => {
    const before = await snapshot();
    const result = await actions.importCompanies({}, form({ file, intent: "preview" }));
    expect(result).toMatchObject({ applied: false, report: { created: [{ name: "Uus Tünnirent" }] } });
    expect(await snapshot()).toEqual(before);
    expect(mocks.revalidateTag).not.toHaveBeenCalled();
  });

  it("a refused file, an invalid form and a missing confirmation", async () => {
    const damaged = new File([new Uint8Array([0xf5])], "companies.csv");
    expect(await actions.importCompanies({}, form({ file: damaged, intent: "apply" }))).toHaveProperty("error");
    expect(await actions.saveCompanyDetails({}, details({ id: "a", lat: "1" }))).toHaveProperty("errors.lat");
    expect(await actions.withdrawFromPublic({}, form({ id: "a", status: "removed" }))).toHaveProperty(
      "errors.confirm",
    );
    expect((await db.select().from(company))[0].status).toBe("unclaimed");
    expect(mocks.revalidateTag).not.toHaveBeenCalled();
  });
});

// Pages are not actions, so check that none was added without the call.
const pages = import.meta.glob<string>("../../src/app/admin/**/page.tsx", {
  query: "?raw",
  import: "default",
  eager: true,
});

it.each(Object.entries(pages))("%s checks access", (_path, source) => {
  expect(source).toContain("await requireAdmin();");
});
