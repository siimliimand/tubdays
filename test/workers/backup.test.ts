import { env } from "cloudflare:workers";
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { GET as tiles } from "@/app/tiles/[file]/route";
import { runBackup } from "@/lib/backup/job";
import { backupKey } from "@/lib/backup/objects";
import { quoteName, splitStatements } from "@/lib/backup/sql";
import { company, place, product, publicPrice, referralEvent } from "@/lib/db/schema";
import { DAILY_JOBS, runDailyJobs } from "../../worker/jobs";
import { db, migrate, reset, row } from "./admin-helpers";

const NOW = new Date("2027-03-28T01:00:00Z");
const KEY = "d1/test/2027-03-28T01-00-00Z.sql.gz";

beforeAll(migrate);
beforeEach(async () => {
  await reset();
  await db.delete(place);
  const { objects } = await env.BACKUPS.list();
  if (objects.length) await env.BACKUPS.delete(objects.map((object) => object.key));
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

async function read(key = KEY): Promise<string> {
  const object = await env.BACKUPS.get(key);
  return new Response(object!.body.pipeThrough(new DecompressionStream("gzip"))).text();
}

async function seed() {
  const text = "Tünn 'kuum'; -- õäöü šž\nteine rida\r\n\"jutumärgid\"";
  await db.insert(company).values([row("a", { description: text }), row("b")]);
  await db.insert(product).values({ id: "p", companyId: "a", type: "wood_tub", name: text });
  await db.insert(publicPrice).values({
    id: "pp",
    companyId: "a",
    productId: "p",
    amount: 9000,
    sourceUrl: "https://naidis.example.invalid",
    checkedAt: "2027-01-01",
  });
  await db.insert(referralEvent).values({
    companyId: "a",
    type: "view",
    page: "/",
    channel: "portal",
    createdAt: "2027-01-01T00:00:00.000Z",
  });
  // Longer than the 100 KB that D1 allows in one statement.
  await db.insert(place).values({
    id: "x",
    slug: "x",
    name: "Võru",
    type: "town",
    countyCode: "86",
    lat: 57.8,
    lng: 27,
    geojson: "õ'".repeat(80_000),
    contentMd: "Šašlõkk\n".repeat(2_000),
  });
}

async function dump() {
  const { results } = await env.DB.prepare(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT GLOB '_cf_*' AND name NOT GLOB 'sqlite_*'",
  ).all<{ name: string }>();
  const tables: Record<string, unknown[]> = {};
  for (const { name } of results) {
    tables[name] = (await env.DB.prepare(`SELECT * FROM ${quoteName(name)} ORDER BY rowid`).all()).results;
  }
  return tables;
}

it("restores every table as it was", async () => {
  await seed();
  const before = await dump();
  await runBackup({ env, now: NOW });

  await reset();
  await db.delete(place);
  await env.DB.batch(splitStatements(await read()).map((statement) => env.DB.prepare(statement)));

  expect(await dump()).toEqual(before);
});

it("includes a table that a later migration adds, and lists the migrations", async () => {
  await env.DB.prepare("CREATE TABLE later (note TEXT)").run();
  await env.DB.prepare("INSERT INTO later VALUES ('uus')").run();
  await runBackup({ env, now: NOW });
  await env.DB.prepare("DROP TABLE later").run();

  const sql = await read();
  expect(sql).toContain(`INSERT INTO "later" ("note") VALUES ('uus');`);
  expect(sql).toMatch(/^-- migrations: .*0000_directory/m);
  expect(sql).not.toContain('"d1_migrations"');
});

it("leaves out sessions and login tokens", async () => {
  // Stand-ins with a column of their own, whether or not the account migration has created the real ones.
  for (const table of ["session", "login_token"]) {
    await env.DB.prepare(`DROP TABLE IF EXISTS ${table}`).run();
    await env.DB.prepare(`CREATE TABLE ${table} (secret TEXT)`).run();
    await env.DB.prepare(`INSERT INTO ${table} (secret) VALUES ('top-secret')`).run();
  }
  await runBackup({ env, now: NOW });

  const sql = await read();
  expect(sql).not.toMatch(/INSERT INTO "(session|login_token)"/);
  expect(sql).not.toContain("top-secret");
});

it("cannot be fetched through the site", async () => {
  await runBackup({ env, now: NOW });
  for (const file of [KEY, KEY.split("/").at(-1)!]) {
    const res = await tiles(new Request(`https://portal.test/tiles/${file}`), { params: Promise.resolve({ file }) });
    expect(res.status).toBe(404);
  }
});

it("deletes old backups after writing the new one", async () => {
  const old = Array.from({ length: 10 }, (_, i) => backupKey("test", new Date(Date.UTC(2026, 0, i + 1))));
  for (const key of old) await env.BACKUPS.put(key, "old");
  await runBackup({ env, now: NOW });

  const { objects } = await env.BACKUPS.list();
  // The new one and the 6 newest old ones.
  expect(objects.map((object) => object.key)).toEqual([...old.slice(4), KEY]);
});

it("sends one alert when the write fails, deletes nothing and runs the next job", async () => {
  const send = vi.fn(async () => ({ messageId: "1" }));
  const remove = vi.fn();
  const broken = {
    ...env,
    ALERT_EMAIL: "owner@example.invalid",
    EMAIL: { send } as unknown as SendEmail,
    BACKUPS: {
      put: async () => {
        throw new Error("R2 is down");
      },
      list: vi.fn(),
      delete: remove,
    } as unknown as R2Bucket,
  };
  const next = vi.fn(async () => {});

  await runDailyJobs([{ name: "database-backup", run: runBackup }, { name: "next", run: next }], {
    env: broken,
    now: NOW,
  });

  expect(send).toHaveBeenCalledTimes(1);
  expect(send).toHaveBeenCalledWith(
    expect.objectContaining({ to: "owner@example.invalid", text: expect.stringContaining("R2 is down") }),
  );
  expect(remove).not.toHaveBeenCalled();
  expect(next).toHaveBeenCalledOnce();
});

it("is one of the daily jobs", () => {
  expect(DAILY_JOBS.map((job) => job.run)).toContain(runBackup);
});
