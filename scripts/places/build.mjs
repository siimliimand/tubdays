/**
 * Rebuilds src/data/places-ee.ts: `node scripts/places/build.mjs`.
 * Coordinates are fetched, never typed. Review the diff before committing.
 */
import { writeFile } from "node:fs/promises";

const INADS = "https://inaadress.maaamet.ee/inaadress/gazetteer";
const NOMINATIM = "https://nominatim.openstreetmap.org/search";

// Slugs are published URLs: never change one, add a redirect in SLUG_REDIRECTS instead.
const counties = [
  ["harju-maakond", "Harju maakond"],
  ["hiiu-maakond", "Hiiu maakond"],
  ["ida-viru-maakond", "Ida-Viru maakond"],
  ["jogeva-maakond", "Jõgeva maakond"],
  ["jarva-maakond", "Järva maakond"],
  ["laane-maakond", "Lääne maakond"],
  ["laane-viru-maakond", "Lääne-Viru maakond"],
  ["polva-maakond", "Põlva maakond"],
  ["parnu-maakond", "Pärnu maakond"],
  ["rapla-maakond", "Rapla maakond"],
  ["saare-maakond", "Saare maakond"],
  ["tartu-maakond", "Tartu maakond"],
  ["valga-maakond", "Valga maakond"],
  ["viljandi-maakond", "Viljandi maakond"],
  ["voru-maakond", "Võru maakond"],
];

// [slug, name, county, the settlement's (or, for Tallinn, municipality's) name in In-ADS]
const towns = [
  ["tallinn", "Tallinn", "Harju"],
  ["tartu", "Tartu", "Tartu"],
  ["parnu", "Pärnu", "Pärnu"],
  ["narva", "Narva", "Ida-Viru"],
  ["kohtla-jarve", "Kohtla-Järve", "Ida-Viru"],
  ["viljandi", "Viljandi", "Viljandi"],
  ["rakvere", "Rakvere", "Lääne-Viru"],
  ["maardu", "Maardu", "Harju"],
  ["kuressaare", "Kuressaare", "Saare"],
  ["voru", "Võru", "Võru"],
  ["valga", "Valga", "Valga"],
  ["haapsalu", "Haapsalu", "Lääne"],
  ["johvi", "Jõhvi", "Ida-Viru"],
  ["paide", "Paide", "Järva"],
  ["keila", "Keila", "Harju"],
  ["saue", "Saue", "Harju"],
  ["polva", "Põlva", "Põlva"],
  ["rapla", "Rapla", "Rapla"],
  ["jogeva", "Jõgeva", "Jõgeva"],
  ["kardla", "Kärdla", "Hiiu"],
].map(([slug, name, county]) => [slug, name, county, name === "Tallinn" ? name : `${name} linn`]);

async function getJson(url, headers) {
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`${response.status} from ${url}`);
  return response.json();
}

/** The one In-ADS administrative unit (EHAK) matching the first filter that matches any. */
async function ehak(query, ...filters) {
  const params = new URLSearchParams({ address: query, features: "EHAK", results: "100" });
  const { addresses = [] } = await getJson(`${INADS}?${params}`);
  const found = filters.map((f) => addresses.filter(f)).find((rows) => rows.length > 0) ?? [];
  if (found.length !== 1) throw new Error(`${query}: expected 1 match, got ${found.length}`);
  return found[0];
}

const place = (type, slug, name, row) => ({
  slug,
  name,
  type,
  countyCode: `EE-${row.ehakmk}`,
  lat: Number(row.viitepunkt_b),
  lng: Number(row.viitepunkt_l),
});

const places = [];
for (const [slug, name] of counties) {
  const row = await ehak(name, (a) => a.maakond === name && !a.omavalitsus && !a.asustusyksus);
  places.push(place("county", slug, name, row));
}
for (const [slug, name, county, unit] of towns) {
  // Tallinn, Narva and other city municipalities have no settlement of their own.
  const isCity = (a) => !a.asustusyksus && (a.omavalitsus === unit || a.omavalitsus === name);
  const inCounty = (a) => a.maakond === `${county} maakond`;
  // The settlement if there is one, otherwise the city municipality.
  const row = await ehak(name, (a) => inCounty(a) && a.asustusyksus === unit, (a) => inCounty(a) && isCity(a));
  places.push(place("town", slug, name, row));
}

// Holiday areas. The islands use their county's point and Otepää its town's.
for (const [slug, name, from] of [["saaremaa", "Saaremaa", "saare-maakond"], ["hiiumaa", "Hiiumaa", "hiiu-maakond"]]) {
  places.push({ ...places.find((p) => p.slug === from), slug, name, type: "area" });
}
const otepaa = await ehak("Otepää", (a) => a.asustusyksus === "Otepää linn");
places.push(place("area", "otepaa", "Otepää", otepaa));

// "Pärnu coast" is no official unit: Häädemeeste, mid-way along the southern coast, stands for it.
const coast = await ehak("Häädemeeste", (a) => a.asustusyksus === "Häädemeeste alevik");
places.push(place("area", "parnu-rannik", "Pärnu rannik", coast));

// Lahemaa is a national park, which In-ADS does not have: OpenStreetMap, relation 7035107.
const params = new URLSearchParams({ q: "Lahemaa rahvuspark", format: "jsonv2", limit: "5" });
const osm = await getJson(`${NOMINATIM}?${params}`, { "User-Agent": "places-dataset-builder/1.0" });
const lahemaa = osm.find((r) => r.osm_type === "relation" && r.osm_id === 7035107);
if (!lahemaa) throw new Error("Lahemaa not found");
const lahemaaPoint = { lat: Number(lahemaa.lat), lng: Number(lahemaa.lon) };
const reverse = new URLSearchParams({ address: "Palmse", features: "EHAK", results: "100" });
const { addresses = [] } = await getJson(`${INADS}?${reverse}`);
// The park spans two counties; its visitor centre in Palmse is in Lääne-Viru.
const palmse = addresses.find((a) => a.asustusyksus === "Palmse küla" && a.maakond === "Lääne-Viru maakond");
if (!palmse) throw new Error("Palmse not found");
places.push({ slug: "lahemaa", name: "Lahemaa", type: "area", countyCode: `EE-${palmse.ehakmk}`, ...lahemaaPoint });

const today = new Date().toISOString().slice(0, 10);
const rows = places
  .map((p) => `  { slug: "${p.slug}", name: "${p.name}", type: "${p.type}", countyCode: "${p.countyCode}", lat: ${p.lat}, lng: ${p.lng} },`)
  .join("\n");

await writeFile(
  new URL("../../src/data/places-ee.ts", import.meta.url),
  `// Generated by scripts/places/build.mjs. Do not edit coordinates by hand.
import type { Place } from "@/lib/geo/types";

export const PLACES_SOURCE = {
  compiled: "${today}",
  sources: [
    "In-ADS, Estonian Land and Spatial Development Board (open data): all entries except Lahemaa",
    "OpenStreetMap contributors (ODbL), relation 7035107: Lahemaa",
  ],
} as const;

/** Old slug → current slug, for renamed places. */
export const SLUG_REDIRECTS: Readonly<Record<string, string>> = {};

export const PLACES: readonly Place[] = [
${rows}
];
`,
);
console.log(`Wrote ${places.length} places`);
