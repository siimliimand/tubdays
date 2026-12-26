import { readdirSync, readFileSync } from "node:fs";
import { getTableColumns } from "drizzle-orm";
import { expect, it } from "vitest";
import { referralEvent } from "./schema";

const migrations = readdirSync("migrations")
  .filter((file) => file.endsWith(".sql"))
  .map((file) => readFileSync(`migrations/${file}`, "utf8"))
  .join("\n");

it("stores nothing about the visitor in referral_event", () => {
  const columns = Object.values(getTableColumns(referralEvent)).map((column) => column.name);
  expect(columns.sort()).toEqual(["channel", "company_id", "created_at", "page", "type"]);
});

it.each([
  "ON `company` (`lat`,`lng`)",
  "ON `company` (`status`)",
  "ON `referral_event` (`company_id`,`created_at`)",
  "ON `place` (`type`)",
])("the migrations create the index %s", (index) => {
  expect(migrations).toContain(index);
});
