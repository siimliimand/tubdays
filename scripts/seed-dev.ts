/**
 * Made-up companies for local development: `npm run seed:dev`. It always writes to the local
 * database and takes no environment, so it can't reach staging or production.
 */
import { parseArgs } from "node:util";
import Papa from "papaparse";
import { PLACES } from "../src/data/places-ee";
import { seedPlaces } from "../src/lib/db/import/places";
import { formatReport, runImport } from "../src/lib/db/import/run";
import { wranglerRunner } from "./import/wrangler";

const checked = new Date().toISOString().slice(0, 10);

const company = (name: string, lat: string, lng: string, extra: Record<string, string>) => ({
  name: `NÄIDIS ${name}`,
  lat,
  lng,
  source_url: "https://naidis.example.invalid",
  collected_at: checked,
  description: "Väljamõeldud näidisfirma arenduseks. Seda ettevõtet pole olemas.",
  price_source_url: "https://naidis.example.invalid/hinnad",
  ...extra,
});

const COMPANIES = [
  company("Tartu tünnid", "58.378", "26.729", {
    website: "https://tartu.example.invalid",
    phone: "+372 0000 0001",
    email: "tartu@example.invalid",
    service_radius_km: "60",
    products: "wood_tub:6; sauna",
    price_wood_tub: "80",
    price_sauna: "120",
    self_pickup: "yes",
  }),
  company("Lõuna saunad", "57.848", "26.996", {
    facebook: "https://facebook.com/naidis.example",
    service_counties: "Võru; Tartu; Põlva",
    products: "sauna; wood_tub:8",
    price_wood_tub: "95",
    price_sauna: "110",
  }),
  company("Põhja mull", "59.432", "24.744", {
    website: "https://tallinn.example.invalid",
    service_radius_km: "40",
    products: "jacuzzi:5; wood_tub:6; sauna",
    price_wood_tub: "90",
    price_sauna: "150",
  }),
  company("Saare tünn", "58.253", "22.485", {
    service_counties: "Saare",
    products: "wood_tub:4",
    price_source_url: "",
  }),
];

async function main() {
  // Local only: keep the emulated database somewhere other than .wrangler/.
  const { values } = parseArgs({ options: { "persist-to": { type: "string" } } });
  const runner = wranglerRunner("local", values["persist-to"]);
  await seedPlaces(PLACES, runner);
  console.log(formatReport(await runImport(Papa.unparse(COMPANIES, { columns: columns() }), runner), { dryRun: false }));
}

function columns(): string[] {
  return [...new Set(COMPANIES.flatMap(Object.keys))];
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
