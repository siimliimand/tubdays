import { expect, it } from "vitest";
import { uniqueSlug } from "./slug";

it("adds -2, -3 on collision", () => {
  expect(uniqueSlug("tunnirent", new Set())).toBe("tunnirent");
  expect(uniqueSlug("tunnirent", new Set(["tunnirent", "tunnirent-2"]))).toBe("tunnirent-3");
});
