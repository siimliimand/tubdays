import { describe, expect, it } from "vitest";
import { buildRobotsTxt } from "./robots";

const txt = buildRobotsTxt({ baseUrl: "https://example.ee", aiCrawlers: ["OAI-SearchBot", "Claude-SearchBot"] });
const rules = [
  "Disallow: /admin",
  "Disallow: /api/",
  "Disallow: /go/",
  "Disallow: /embed/",
  "Disallow: /otsi",
  "Allow: /",
];

describe("buildRobotsTxt", () => {
  it("gives everyone and each AI crawler the same rules, then the sitemap", () => {
    expect(txt).toBe(
      [
        ["User-agent: *", ...rules].join("\n"),
        ["User-agent: OAI-SearchBot", ...rules].join("\n"),
        ["User-agent: Claude-SearchBot", ...rules].join("\n"),
        "Sitemap: https://example.ee/sitemap.xml\n",
      ].join("\n\n"),
    );
  });
});
