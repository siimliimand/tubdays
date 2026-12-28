import { describe, expect, it } from "vitest";
import { parseFeedForm } from "./forms";

const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.append(name, value);
  return data;
};
const parse = (fields: Record<string, string>, needsUrl = true) => parseFeedForm(form(fields), { needsUrl });

describe("parseFeedForm", () => {
  it("reads every field and rewrites webcal", () => {
    const result = parse({
      label: " Suur tünn ",
      url: "webcal://calendar.example.com/a.ics",
      productType: "wood_tub",
      allDayOnly: "on",
      include: "tünn, rent,tünn,",
      exclude: "hooldus\nvaba",
    });
    expect(result).toEqual({
      ok: true,
      value: {
        label: "Suur tünn",
        url: "https://calendar.example.com/a.ics",
        productType: "wood_tub",
        unitId: null,
        allDayOnly: true,
        includeKeywords: ["tünn", "rent"],
        excludeKeywords: ["hooldus", "vaba"],
      },
    });
  });

  it("asks for a label and a usable link", () => {
    expect(parse({ url: "http://calendar.example.com/a.ics" })).toMatchObject({
      ok: false,
      errors: { label: expect.any(String), url: expect.any(String) },
    });
    expect(parse({ label: "A" })).toMatchObject({ ok: false, errors: { url: expect.any(String) } });
  });

  it("keeps the stored link when the field is left empty while editing", () => {
    expect(parse({ label: "A" }, false)).toMatchObject({ ok: true, value: { url: null, productType: null } });
    expect(parse({ label: "A", url: "https://localhost/a" }, false)).toMatchObject({ ok: false });
  });

  it("reads the chosen unit", () => {
    expect(parse({ label: "A", unitId: "u1" }, false)).toMatchObject({ ok: true, value: { unitId: "u1" } });
    expect(parse({ label: "A", unitId: "" }, false)).toMatchObject({ ok: true, value: { unitId: null } });
  });

  it("limits the filters", () => {
    expect(parse({ label: "A", include: "x".repeat(51) }, false)).toMatchObject({ ok: false });
  });
});
