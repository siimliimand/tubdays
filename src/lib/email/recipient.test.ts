import { describe, expect, it } from "vitest";
import { deliveryAddress } from "./recipient";

const env = (ENVIRONMENT: string, EMAIL_TEST_RECIPIENT?: string) =>
  ({ ENVIRONMENT, EMAIL_TEST_RECIPIENT }) as unknown as Cloudflare.Env;

describe("deliveryAddress", () => {
  it("keeps the address in production, whatever the test recipient", () => {
    expect(deliveryAddress(env("production", "test@example.com"), "real@example.com")).toBe("real@example.com");
  });

  it.each(["staging", "development", "test", ""])("redirects to the test recipient in '%s'", (name) => {
    expect(deliveryAddress(env(name, " test@example.com "), "real@example.com")).toBe("test@example.com");
  });

  it.each([undefined, "", "  "])("sends nowhere outside production without one (%j)", (recipient) => {
    expect(deliveryAddress(env("staging", recipient), "real@example.com")).toBeNull();
  });
});
