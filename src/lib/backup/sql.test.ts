import { describe, expect, it } from "vitest";
import { formatBackup, insertStatements, quoteName, quoteValue, splitStatements, tablesOf } from "./sql";

describe("quoteValue", () => {
  it.each([
    [null, "NULL"],
    [0, "0"],
    [-59.4375, "-59.4375"],
    [Infinity, "9e999"],
    [-Infinity, "-9e999"],
    [NaN, "NULL"],
    [true, "1"],
    ["Õunapuu 'tünn'\nšžäöü", "'Õunapuu ''tünn''\nšžäöü'"],
    ["", "''"],
    ["a\0b", "CAST(X'610062' AS TEXT)"],
    [[0, 15, 255], "X'000fff'"],
  ])("writes %j", (value, sql) => expect(quoteValue(value)).toBe(sql));

  it("refuses what SQLite cannot hold", () => expect(() => quoteValue({})).toThrow(TypeError));

  it("quotes names", () => expect(quoteName('a"b')).toBe('"a""b"'));
});

it("keeps every statement under the D1 limit, also for long values", () => {
  const long = "õ'🛁".repeat(60_000);
  const statements = insertStatements("place", [{ id: "a", geojson: long, content_md: long }]);
  const bytes = statements.map((statement) => new TextEncoder().encode(statement).length);
  expect(Math.max(...bytes)).toBeLessThan(100_000);
  expect(statements.at(-1)).toBe('DROP TABLE "_restore_value"');
});

it("splits a backup back into statements, ignoring semicolons and dashes inside text", () => {
  const rows = [{ id: "a", note: "x;\n-- not a comment; 'quoted'" }, { id: "b;", note: null }];
  const backup = formatBackup({
    createdAt: new Date("2027-01-02T01:00:00Z"),
    migrations: ["0000_directory.sql"],
    tables: [
      { name: "company", rows },
      { name: "place", rows: [] },
    ],
  });
  expect(splitStatements(backup)).toEqual(["PRAGMA defer_foreign_keys = true", ...insertStatements("company", rows)]);
  expect(tablesOf(backup)).toEqual(["company", "place"]);
});

it("refuses a file that is not a backup", () => {
  expect(() => tablesOf("DELETE FROM company;")).toThrow("Not a portal backup");
});
