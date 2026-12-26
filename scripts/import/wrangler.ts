/** A {@link SqlRunner} that reaches local or remote D1 through `wrangler d1 execute`. */
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { SqlRunner } from "../../src/lib/db/import/run";

const root = fileURLToPath(new URL("../..", import.meta.url));

export function wranglerRunner(env: string, persistTo: string | undefined): SqlRunner {
  const target = env === "local" ? ["--local"] : ["--env", env, "--remote"];
  if (persistTo) target.push("--persist-to", persistTo);

  function execute(args: string[]): { results: Record<string, unknown>[] }[] {
    const bin = join(root, "node_modules", ".bin", "wrangler");
    try {
      const output = execFileSync(bin, ["d1", "execute", "DB", ...target, "--json", "--yes", ...args], {
        cwd: root,
        encoding: "utf8",
        maxBuffer: 256 * 1024 * 1024,
        stdio: ["ignore", "pipe", "pipe"],
      });
      return JSON.parse(output.slice(output.indexOf("[")));
    } catch (error) {
      const { stdout = "", stderr = "" } = error as { stdout?: string; stderr?: string };
      const detail = `${stdout}${stderr}`.trim() || String(error);
      const hint = detail.includes("no such table")
        ? `\nApply the migrations first: npx wrangler d1 migrations apply DB ${target.join(" ")}`
        : "";
      throw new Error(`wrangler d1 execute failed:\n${detail}${hint}`);
    }
  }

  return {
    async query(statements) {
      return execute(["--command", statements.join("; ")]).map(({ results }) => results);
    },
    async execute(statements) {
      const dir = mkdtempSync(join(tmpdir(), "company-import-"));
      try {
        const file = join(dir, "import.sql");
        writeFileSync(file, statements.map((statement) => `${statement};\n`).join(""));
        execute(["--file", file]);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    },
  };
}
