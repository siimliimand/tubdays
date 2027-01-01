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

/** Both for a company with saunas and tubs. Otherwise by the first product that has a drawing, or the wood-fired tub. */
export function drawingFor(products: readonly { type: ProductType }[]): Drawing {
  const drawings = products.map(({ type }) => DRAWING[type]).filter((drawing) => drawing !== undefined);
  if (drawings.includes("sauna") && drawings.some((drawing) => drawing !== "sauna")) return "saunaAndTub";
  return drawings[0] ?? "wood";
}
