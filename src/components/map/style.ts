/**
 * A quiet base map, so that the companies stand out: land, water, forest, roads and borders, and nothing
 * else. The place names keep the library's own rules.
 */
import { exp, LineSymbolizer, PolygonSymbolizer, type PaintRule } from "protomaps-leaflet";

export const WATER = "#cfe5ef";

const kind = (...kinds: string[]): PaintRule["filter"] => (_zoom, feature) => kinds.includes(String(feature.props.kind));

export const PAINT_RULES: PaintRule[] = [
  { dataLayer: "earth", symbolizer: new PolygonSymbolizer({ fill: "#f8faf8" }) },
  {
    dataLayer: "landuse",
    symbolizer: new PolygonSymbolizer({ fill: "#eaf2ea" }),
    filter: kind("forest", "wood", "national_park", "nature_reserve"),
  },
  { dataLayer: "water", symbolizer: new PolygonSymbolizer({ fill: WATER }), filter: (_zoom, { geomType }) => geomType === 3 },
  {
    dataLayer: "roads",
    minzoom: 12,
    symbolizer: new LineSymbolizer({ color: "#e2e9ed", width: exp(1.6, [[12, 0.5], [18, 10]]) }),
    filter: kind("minor_road"),
  },
  {
    dataLayer: "roads",
    symbolizer: new LineSymbolizer({ color: "#d3dde3", width: exp(1.6, [[6, 0.5], [12, 2], [18, 13]]) }),
    filter: kind("major_road", "highway"),
  },
  { dataLayer: "boundaries", symbolizer: new LineSymbolizer({ color: "#a9bdc9", width: 1, dash: [3, 2] }) },
];
