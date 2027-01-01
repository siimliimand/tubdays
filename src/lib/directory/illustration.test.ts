import { describe, expect, it } from "vitest";
import { PRODUCT_TYPES, type ProductType } from "@/lib/db/validation";
import { drawingFor } from "./illustration";

const products = (...types: ProductType[]) => types.map((type) => ({ type }));

describe("drawingFor", () => {
  it("follows the first product", () => {
    expect(drawingFor(products("jacuzzi", "wood_tub"))).toBe("electric");
    expect(drawingFor(products("wood_tub", "jacuzzi"))).toBe("wood");
  });

  it("shows both for a company with saunas and tubs, in any order", () => {
    expect(drawingFor(products("sauna", "wood_tub"))).toBe("saunaAndTub");
    expect(drawingFor(products("jacuzzi", "sauna"))).toBe("saunaAndTub");
    expect(drawingFor(products("sauna", "other"))).toBe("sauna");
  });

  it("skips a product without a drawing", () => {
    expect(drawingFor(products("other", "jacuzzi"))).toBe("electric");
  });

  it.each([[products()], [products("other")]])("falls back to the wood-fired tub (%#)", (list) => {
    expect(drawingFor(list)).toBe("wood");
  });

  it("has an answer for every type", () => {
    for (const type of PRODUCT_TYPES) expect(drawingFor(products(type))).toBeTruthy();
  });
});
