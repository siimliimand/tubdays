import { describe, expect, it } from "vitest";
import * as validation from "@/lib/db/validation";
import * as geo from "@/lib/geo";
import { MIN_MANUAL_QUERY_LENGTH, MIN_QUERY_LENGTH, PRODUCT_TYPES } from "./constants";

describe("client-side copies", () => {
  it("equal the values they were copied from", () => {
    expect(PRODUCT_TYPES).toEqual(validation.PRODUCT_TYPES);
    expect(MIN_QUERY_LENGTH).toBe(geo.MIN_QUERY_LENGTH);
    expect(MIN_MANUAL_QUERY_LENGTH).toBe(geo.MIN_MANUAL_QUERY_LENGTH);
  });
});
