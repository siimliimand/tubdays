/** Which drawing stands in for a company without a photo. The same type always gets the same one. */
import type { ProductType } from "@/lib/db/validation";

export type Drawing = "wood" | "electric" | "sauna" | "saunaAndTub";

const DRAWING: Record<ProductType, Drawing | undefined> = {
  wood_tub: "wood",
  electric_tub: "electric",
  jacuzzi: "electric",
  sauna: "sauna",
  combo: "saunaAndTub",
  other: undefined,
};

/** By the first product that has a drawing, otherwise the wood-fired tub. */
export function drawingFor(products: readonly { type: ProductType }[]): Drawing {
  return products.map(({ type }) => DRAWING[type]).find(Boolean) ?? "wood";
}
