/** Test helper: builds research CSV text from row objects. All companies here are fictional. */
import Papa from "papaparse";

export const BASE_ROW = {
  name: "Test Tünnirent",
  lat: "58.378",
  lng: "26.729",
  source_url: "https://example.com",
  collected_at: "2027-01-15",
};

export function csv(...rows: Record<string, string>[]): string {
  const full = rows.map((row) => ({ ...BASE_ROW, ...row }));
  const columns = [...new Set(full.flatMap(Object.keys))];
  return Papa.unparse(full, { columns, newline: "\n" });
}
