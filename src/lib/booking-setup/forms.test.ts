import { describe, expect, it } from "vitest";
import { parseBlock, parseSettings, parseUnits } from "./forms";
import { cancellationTemplate, rentalTermsTemplate, TIME_DEFAULTS } from "./templates";

const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.append(name, value);
  return data;
};
const HOUR = 3_600_000;
const NOW = new Date("2027-04-10T09:00:00Z");

const settings = (extra: Record<string, string> = {}) =>
  parseSettings(form({ ...TIME_DEFAULTS, rentalTerms: "Üks\r\nKaks", cancellationPolicy: "Kolm", ...extra }));

describe("parseSettings", () => {
  it("reads the times and texts", () => {
    expect(settings()).toEqual({
      ok: true,
      value: { ...TIME_DEFAULTS, rentalTerms: "Üks\nKaks", cancellationPolicy: "Kolm" },
    });
  });

  it("refuses a delivery that ends before it starts, with the reason", () => {
    expect(settings({ deliveryFrom: "18:00", deliveryTo: "16:00" })).toMatchObject({
      ok: false,
      errors: { deliveryTo: expect.stringContaining("enne algust") },
    });
    expect(settings({ deliveryFrom: "16:00", deliveryTo: "16:00" }).ok).toBe(true);
  });

  it("wants real times and both texts, each within 3000 characters", () => {
    expect(settings({ pickupBy: "24:00", rentalTerms: "", cancellationPolicy: "x".repeat(3001) })).toMatchObject({
      ok: false,
      errors: { pickupBy: expect.any(String), rentalTerms: expect.any(String), cancellationPolicy: expect.any(String) },
    });
  });

  it("starts from templates it accepts itself", () => {
    expect(settings({ rentalTerms: rentalTermsTemplate(), cancellationPolicy: cancellationTemplate() }).ok).toBe(true);
  });
});

describe("parseUnits", () => {
  const products = [{ id: "p1" }];
  const units = [{ id: "u1", productId: "p1" }];
  const parse = (fields: Record<string, string>) => parseUnits(form(fields), products, units);

  it("renames, deactivates, adds and sets buffers", () => {
    const fields = { "unit.u1.name": "Suur", "new.p1": "Väike", "before.p1": "2", "after.p1": "" };
    expect(parse(fields)).toEqual({
      ok: true,
      value: {
        changed: [{ id: "u1", name: "Suur", active: false }],
        added: [{ productId: "p1", name: "Väike" }],
        buffers: [{ productId: "p1", beforeHours: 2, afterHours: 0 }],
      },
    });
  });

  it("reads nothing about products and units that are not the company's", () => {
    expect(parse({ "unit.other.name": "X", "new.other": "Y", "before.other": "1" })).toEqual({
      ok: true,
      value: { changed: [], added: [], buffers: [] },
    });
  });

  it.each(["73", "-1", "1.5", "a"])("refuses a buffer of %s hours", (hours) => {
    expect(parse({ "before.p1": hours })).toMatchObject({ ok: false, errors: { "before.p1": expect.any(String) } });
  });

  it("refuses an emptied or long name", () => {
    expect(parse({ "unit.u1.name": " " }).ok).toBe(false);
    expect(parse({ "new.p1": "x".repeat(61) }).ok).toBe(false);
  });
});

describe("parseBlock", () => {
  const block = (fields: Record<string, string>) => parseBlock(form(fields), NOW);
  const hours = (from: string, to?: string) => {
    const result = block(to ? { from, to } : { from });
    return result.ok ? (result.value.end - result.value.start) / HOUR : result.errors;
  };

  it("covers whole Tallinn days, also when the clocks change", () => {
    expect(hours("2027-06-12")).toBe(24);
    expect(hours("2027-06-12", "2027-06-13")).toBe(48);
    expect(hours("2027-10-31")).toBe(25);
    expect(hours("2028-03-26")).toBe(23);
    expect(block({ from: "2027-10-31" })).toMatchObject({
      value: { start: Date.parse("2027-10-30T21:00:00Z"), end: Date.parse("2027-10-31T22:00:00Z"), note: null },
    });
  });

  it.each([
    [{ from: "" }, "from"],
    [{ from: "2027-02-30" }, "from"],
    [{ from: "2027-06-12", to: "2027-06-11" }, "to"],
    [{ from: "2027-04-01", to: "2027-04-09" }, "to"],
    [{ from: "2027-06-12", to: "2028-06-12" }, "to"],
    [{ from: "2030-01-01" }, "to"],
    [{ from: "2027-06-12", note: "x".repeat(201) }, "note"],
  ])("refuses %j", (fields, field) => {
    expect(block(fields as Record<string, string>)).toMatchObject({ ok: false, errors: { [field]: expect.any(String) } });
  });

  it("takes a block that began in the past and has not ended", () => {
    expect(block({ from: "2027-04-09", to: "2027-04-10" }).ok).toBe(true);
  });
});
