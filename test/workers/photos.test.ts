/** Scenarios of the company-photos spec. All companies here are fictional. */
import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/minu/[slug]/fotod/upload/route";
import * as actions from "@/app/minu/[slug]/fotod/actions";
import { GET } from "@/app/photos/[id]/[size]/route";
import { SESSION_COOKIE } from "@/lib/account/session";
import { TERMS_VERSION } from "@/lib/account/terms";
import { createSession } from "@/lib/account/users";
import { accountUser, company, companyPhoto, companyUser } from "@/lib/db/schema";
import { readCompanies } from "@/lib/directory/read";
import { removePhotoAsAdmin } from "@/lib/photos/admin-actions";
import { cleanupPhotos } from "@/lib/photos/cleanup";
import { MAX_BYTES, photoKey } from "@/lib/photos/files";
import { listPublicPhotos } from "@/lib/photos/store";
import { db, form, migrate, reset, row } from "./admin-helpers";
import { PHONE_PHOTO } from "./photo-fixture";

const mocks = vi.hoisted(() => ({
  cookies: new Map<string, string>(),
  admin: false,
  revalidateTag: vi.fn(),
}));

vi.mock("next/headers", () => ({
  headers: async () => new Headers(mocks.admin ? { "cf-access-jwt-assertion": "good" } : {}),
  cookies: async () => ({
    get: (name: string) => (mocks.cookies.has(name) ? { name, value: mocks.cookies.get(name)! } : undefined),
    set: (name: string, value: string) => mocks.cookies.set(name, value),
  }),
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));
vi.mock("next/cache", () => ({ revalidateTag: mocks.revalidateTag }));
// "good" stands for a token that Access signed.
vi.mock("@/lib/access", () => ({
  verifyAccessJwt: async (token: string | null) => (token === "good" ? { email: "owner@example.com" } : null),
}));

const ORIGIN = "https://portal.example";

beforeAll(migrate);
beforeEach(async () => {
  await reset();
  await db.delete(accountUser);
  const stored = await env.FILES.list();
  await env.FILES.delete(stored.objects.map((object) => object.key));
  await db.insert(company).values([
    row("acme", { name: "Acme", status: "claimed", dataSource: "company" }),
    row("other", { name: "Other", status: "claimed", dataSource: "company" }),
  ]);
  await db.insert(accountUser).values({ id: "u1", email: "mari@example.com", createdAt: "2027-01-01" });
  await db.insert(companyUser).values({
    companyId: "acme",
    userId: "u1",
    termsVersion: TERMS_VERSION,
    termsAcceptedAt: "2027-01-01",
    createdAt: "2027-01-01",
  });
  mocks.cookies.clear();
  mocks.cookies.set(SESSION_COOKIE, await createSession(db, "u1", new Date()));
  mocks.admin = false;
  mocks.revalidateTag.mockClear();
});

interface Upload {
  slug?: string;
  file?: Blob;
  name?: string;
  rights?: boolean;
  origin?: string | null;
  length?: number;
}

async function upload({
  slug = "acme",
  file = new Blob([PHONE_PHOTO], { type: "image/jpeg" }),
  name = "tub.jpg",
  rights = true,
  origin = ORIGIN,
  length,
}: Upload = {}) {
  const body = new FormData();
  if (rights) body.set("rights", "on");
  body.set("file", file, name);
  const headers = new Headers();
  if (origin) headers.set("origin", origin);
  if (length) headers.set("content-length", String(length));
  const request = new Request(`${ORIGIN}/minu/${slug}/fotod/upload`, { method: "POST", body, headers });
  const response = await POST(request, { params: Promise.resolve({ slug }) });
  return { status: response.status, ...(await response.json<{ id?: string; error?: string }>()) };
}

const serve = (id: string, size: string, headers?: HeadersInit) =>
  GET(new Request(`${ORIGIN}/photos/${id}/${size}`, { headers }), { params: Promise.resolve({ id, size }) });

const rows = () => db.select().from(companyPhoto);
const keys = async () => (await env.FILES.list({ prefix: "photos/" })).objects.map((object) => object.key).sort();
const cardOf = async (slug: string) => (await readCompanies(db)).find((c) => c.slug === slug)?.photo;

/** Rows and files for `count` photos, without processing anything. */
async function seed(count: number, companyId = "acme") {
  const ids = Array.from({ length: count }, (_, i) => `${companyId}-p${i}`);
  for (const [position, id] of ids.entries()) {
    const at = "2027-01-01T00:00:00.000Z";
    await db.insert(companyPhoto).values({ id, companyId, position, size: 2, rightsConfirmedAt: at, createdAt: at });
    await env.FILES.put(photoKey(companyId, id, "card"), "c");
    await env.FILES.put(photoKey(companyId, id, "page"), "p");
  }
  return ids;
}

const info = async (response: Response) => env.IMAGES.info(response.body!);

describe("upload", () => {
  it("stores two sizes and records who confirmed the right to publish", async () => {
    const { status, id } = await upload();
    expect(status).toBe(201);
    expect(await keys()).toEqual([photoKey("acme", id!, "card"), photoKey("acme", id!, "page")]);
    const [stored] = await rows();
    expect(stored).toMatchObject({ id, companyId: "acme", position: 0, uploadedBy: "u1" });
    expect(stored.size).toBeGreaterThan(0);
    expect(stored.rightsConfirmedAt).toBe(stored.createdAt);
    expect(mocks.revalidateTag).toHaveBeenCalledExactlyOnceWith("directory", { expire: 0 });
    expect(await cardOf("acme")).toBe(`/photos/${id}/card`);
  });

  it("serves neither size with the GPS position or camera, upright and not enlarged", async () => {
    const { id } = await upload();
    for (const [size, width, height] of [
      ["card", 480, 960],
      // The upright photo is 1000 wide, under the page width of 1600.
      ["page", 1000, 2000],
    ] as const) {
      const response = await serve(id!, size);
      expect(response.headers.get("content-type")).toBe("image/webp");
      const bytes = new TextDecoder("latin1").decode(await response.clone().arrayBuffer());
      for (const trace of ["GPSMARKER", "TestCamera", "Exif", "EXIF"]) expect(bytes).not.toContain(trace);
      expect(await info(response)).toMatchObject({ format: "image/webp", width, height });
    }
  });

  it.each([
    ["an HTML file named tub.jpg", new Blob(["<!doctype html><script>alert(1)</script>"], { type: "image/jpeg" })],
    ["an SVG", new Blob(['<svg xmlns="http://www.w3.org/2000/svg"/>'], { type: "image/svg+xml" })],
  ])("refuses %s and stores nothing", async (_name, file) => {
    expect(await upload({ file })).toEqual({ status: 400, error: "type" });
    expect(await rows()).toEqual([]);
    expect(await keys()).toEqual([]);
  });

  it("refuses a picture that can't be read", async () => {
    const file = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0, 1, 2, 3])]);
    expect(await upload({ file })).toEqual({ status: 400, error: "unreadable" });
    expect(await keys()).toEqual([]);
  });

  it("refuses more than 10 MB, by the declared length before reading it", async () => {
    const file = new Blob([PHONE_PHOTO, new Uint8Array(MAX_BYTES)]);
    expect(await upload({ file })).toEqual({ status: 413, error: "size" });
    expect(await upload({ length: MAX_BYTES * 2 })).toEqual({ status: 413, error: "size" });
    expect(await keys()).toEqual([]);
  });

  it("refuses a ninth photo", async () => {
    await seed(8);
    expect(await upload()).toEqual({ status: 409, error: "count" });
    expect(await rows()).toHaveLength(8);
    expect(await keys()).toHaveLength(16);
  });

  it("lets only one of two uploads take the last place", async () => {
    await seed(7);
    const results = await Promise.all([upload(), upload()]);
    expect(results.map((result) => result.status).sort()).toEqual([201, 409]);
    expect(await rows()).toHaveLength(8);
    expect(await keys()).toHaveLength(16);
  });

  it.each<[string, Upload, number]>([
    ["without the confirmation", { rights: false }, 400],
    ["from another site", { origin: "https://evil.example" }, 403],
    ["without an origin", { origin: null }, 403],
    ["for someone else's company", { slug: "other" }, 404],
  ])("refuses an upload %s", async (_name, options, status) => {
    expect((await upload(options)).status).toBe(status);
    expect(await rows()).toEqual([]);
    expect(await keys()).toEqual([]);
  });

  it("refuses a visitor who is not logged in", async () => {
    mocks.cookies.clear();
    expect(await upload()).toEqual({ status: 401, error: "login" });
  });

  it("refuses before the terms are accepted and on a hidden company", async () => {
    await db.update(companyUser).set({ termsVersion: null, termsAcceptedAt: null });
    expect((await upload()).status).toBe(403);
    await db.update(companyUser).set({ termsVersion: TERMS_VERSION, termsAcceptedAt: "2027-01-01" });
    await db.update(company).set({ status: "hidden" }).where(eq(company.id, "acme"));
    expect((await upload()).status).toBe(403);
    expect(await keys()).toEqual([]);
  });
});

describe("serving", () => {
  it("caches for a day and answers a matching ETag without a body", async () => {
    const [id] = await seed(1);
    const response = await serve(id, "card");
    expect(response.headers.get("cache-control")).toBe("public, max-age=86400");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(await response.text()).toBe("c");
    const again = await serve(id, "card", { "if-none-match": response.headers.get("etag")! });
    expect(again.status).toBe(304);
  });

  it("answers 404 for an unknown photo or size", async () => {
    const [id] = await seed(1);
    for (const [photo, size] of [["nope", "card"], [id, "huge"]]) expect((await serve(photo, size)).status).toBe(404);
  });

  it.each(["hidden", "removed"] as const)("answers 404 once the company is %s", async (status) => {
    const [id] = await seed(1);
    await db.update(company).set({ status }).where(eq(company.id, "acme"));
    expect((await serve(id, "card")).status).toBe(404);
    expect((await serve(id, "page")).status).toBe(404);
    expect(await listPublicPhotos(db, "acme")).toEqual([]);
  });
});

/** An action on a company's photo, as the dashboard form sends it. */
const act = (name: keyof typeof actions, fields: Record<string, string>) => actions[name]({}, form(fields));

describe("order and removal", () => {
  it("shows the photo moved first on the cards", async () => {
    const [first, second] = await seed(2);
    expect(await cardOf("acme")).toBe(`/photos/${first}/card`);
    expect(await act("moveCompanyPhoto", { slug: "acme", photo: second, step: "-1" })).toEqual({ saved: true });
    expect(await cardOf("acme")).toBe(`/photos/${second}/card`);
    expect((await listPublicPhotos(db, "acme")).map((p) => p.id)).toEqual([second, first]);
    expect(mocks.revalidateTag).toHaveBeenCalledWith("directory", { expire: 0 });
  });

  it("leaves the order alone at either end", async () => {
    const [first, second] = await seed(2);
    await act("moveCompanyPhoto", { slug: "acme", photo: first, step: "-1" });
    await act("moveCompanyPhoto", { slug: "acme", photo: second, step: "1" });
    expect((await listPublicPhotos(db, "acme")).map((p) => p.id)).toEqual([first, second]);
  });

  it("deletes the row and both files", async () => {
    const [first, second] = await seed(2);
    expect(await act("deleteCompanyPhoto", { slug: "acme", photo: first })).toEqual({ saved: true });
    expect((await rows()).map((r) => r.id)).toEqual([second]);
    expect(await keys()).toEqual([photoKey("acme", second, "card"), photoKey("acme", second, "page")]);
    expect((await serve(first, "card")).status).toBe(404);
  });

  it.each(["moveCompanyPhoto", "deleteCompanyPhoto"] as const)("%s touches only one's own company", async (name) => {
    const theirs = await seed(2, "other");
    // Through their company, and through one's own with their photo's id.
    await expect(act(name, { slug: "other", photo: theirs[1], step: "-1" })).rejects.toThrow("NOT_FOUND");
    await act(name, { slug: "acme", photo: theirs[1], step: "-1" });
    expect((await listPublicPhotos(db, "other")).map((p) => p.id)).toEqual(theirs);
    expect(await keys()).toHaveLength(4);
    mocks.cookies.clear();
    await expect(act(name, { slug: "acme", photo: theirs[0] })).rejects.toThrow("REDIRECT /sisene");
  });

  it("lets the admin delete any photo, and no one else use that action", async () => {
    const [id] = await seed(1, "other");
    const submission = form({ id: "other", photo: id });
    await expect(removePhotoAsAdmin({}, submission)).rejects.toThrow();
    expect(await rows()).toHaveLength(1);
    mocks.admin = true;
    expect(await removePhotoAsAdmin({}, submission)).toEqual({ saved: true });
    expect(await rows()).toEqual([]);
    expect(await keys()).toEqual([]);
  });
});

describe("cleanup", () => {
  const run = (hoursFromNow: number) => cleanupPhotos({ env, now: new Date(Date.now() + hoursFromNow * 3_600_000) });

  it("deletes files without a row once they are a day old, and only those", async () => {
    const [kept] = await seed(1);
    await seed(1, "other");
    // A deleted company takes its rows; an upload that failed halfway never had one.
    await db.delete(company).where(eq(company.id, "other"));
    await env.FILES.put(photoKey("acme", "failed", "card"), "x");
    await env.FILES.put("tiles/estonia.pmtiles", "map");

    await run(23);
    expect(await keys()).toHaveLength(5);
    await run(25);
    expect(await keys()).toEqual([photoKey("acme", kept, "card"), photoKey("acme", kept, "page")]);
    expect(await env.FILES.head("tiles/estonia.pmtiles")).not.toBeNull();
  });
});
