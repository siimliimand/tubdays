import { describe, expect, it } from "vitest";
import { parseLocalDate } from "@/lib/pricing";
import { fixtureCompany } from "./fixtures";
import { priceFor } from "./price";
import type { DirectoryPrice } from "./types";

const now = parseLocalDate("2027-08-01")!;
const price = (amount: number, daysOld: number, extra: Partial<DirectoryPrice> = {}): DirectoryPrice => ({
  amount,
  source: `https://example.invalid/${amount}`,
  checkedAt: parseLocalDate(new Date(Date.UTC(2027, 7, 1 - daysOld)).toISOString().slice(0, 10))!,
  ...extra,
});
const company = (...prices: DirectoryPrice[]) => fixtureCompany("a", { priceStatus: "public_from", prices });

describe("priceFor", () => {
  it("skips a stale price and shows the newer one with its source and date", () => {
    const fresh = price(9000, 10);
    expect(priceFor(company(price(5000, 200), fresh), now)).toEqual({
      kind: "from",
      amount: 9000,
      source: fresh.source,
      checkedAt: fresh.checkedAt,
    });
  });

  it("chooses the lowest of the current prices", () => {
    expect(priceFor(company(price(9000, 1), price(7000, 1)), now)).toMatchObject({ amount: 7000 });
  });

  it("says stale when every price is", () => {
    expect(priceFor(company(price(5000, 200)), now)).toEqual({ kind: "ask", reason: "STALE" });
  });

  it("limits to the product type", () => {
    const it = company(price(5000, 1), price(9000, 1, { productType: "sauna" }));
    expect(priceFor(it, now, "sauna")).toMatchObject({ amount: 9000 });
    expect(priceFor(it, now, "jacuzzi")).toEqual({ kind: "ask", reason: "NO_PRICE" });
  });

  it("shows no amount for a company with status none", () => {
    expect(priceFor({ ...company(price(5000, 1)), priceStatus: "none" }, now)).toEqual({
      kind: "ask",
      reason: "NO_PRICE",
    });
  });
});
