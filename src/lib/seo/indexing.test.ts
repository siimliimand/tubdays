import { describe, expect, it } from "vitest";
import { robotsHeader } from "./indexing";

describe("robotsHeader", () => {
  it("lets search engines index production only", () => {
    expect(robotsHeader("production")).toBeNull();
    for (const environment of ["staging", "development", "", undefined]) {
      expect(robotsHeader(environment)).toBe("noindex, nofollow");
    }
  });
});
