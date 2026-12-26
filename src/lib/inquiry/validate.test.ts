import { describe, expect, it } from "vitest";
import { estonianDate } from "@/lib/directory/today";
import { localDate } from "@/lib/pricing";
import { parseInquiry } from "./validate";

const today = localDate("2027-06-01");

const valid = {
  dateFrom: "2027-06-12",
  dateTo: "2027-06-13",
  place: "Tartu",
  name: "Mari Maasikas",
  email: "mari@example.com",
  consent: "on",
};

function parse(fields: Record<string, string> = {}, at = today) {
  const form = new FormData();
  for (const [name, value] of Object.entries({ ...valid, ...fields })) form.append(name, value);
  return parseInquiry(form, at);
}

const errors = (fields: Record<string, string>, at = today) => {
  const result = parse(fields, at);
  return result.ok ? {} : result.errors;
};

describe("parseInquiry", () => {
  it("accepts the required fields alone", () => {
    expect(parse()).toEqual({
      ok: true,
      value: {
        dateFrom: "2027-06-12",
        dateTo: "2027-06-13",
        place: "Tartu",
        name: "Mari Maasikas",
        email: "mari@example.com",
        productType: null,
        people: null,
        message: null,
        phone: null,
      },
    });
  });

  it("keeps the optional fields, trimmed", () => {
    const result = parse({
      productType: "wood_tub",
      people: " 6 ",
      message: "  Tere\r\nkas saab?  ",
      phone: "+372 5000 0001",
      email: " mari@example.com ",
    });
    expect(result.ok && result.value).toMatchObject({
      productType: "wood_tub",
      people: 6,
      message: "Tere\nkas saab?",
      phone: "+372 5000 0001",
      email: "mari@example.com",
    });
  });

  it("puts single-line fields on one line", () => {
    const result = parse({ name: "Mari\r\nBcc: x", place: " Tartu,\n\tRiia 1\u0000 " });
    expect(result.ok && result.value).toMatchObject({ name: "Mari Bcc: x", place: "Tartu, Riia 1" });
  });

  it("names every missing field", () => {
    const result = parseInquiry(new FormData(), today);
    expect(!result.ok && Object.keys(result.errors).sort()).toEqual(
      ["consent", "dateFrom", "dateTo", "email", "name", "place"].sort(),
    );
  });

  it.each([
    ["place", "  "],
    ["place", "a".repeat(101)],
    ["name", "a".repeat(101)],
    ["email", "mari"],
    ["email", "a@example.com,b@example.com"],
    ["phone", "helista mulle"],
    ["productType", "boat"],
    ["people", "0"],
    ["people", "101"],
    ["people", "2.5"],
    ["message", "a".repeat(2001)],
    ["consent", ""],
    ["dateFrom", "12.06.2027"],
    ["dateTo", "2027-02-30"],
  ])("rejects %s = %j", (field, value) => {
    expect(Object.keys(errors({ [field]: value }))).toEqual([field]);
  });

  it("counts a line break as one character of the message", () => {
    expect(errors({ message: "a\r\n".repeat(1000) })).toEqual({});
  });

  describe("dates", () => {
    it("takes today in Tallinn, which is already tomorrow late in the UTC evening", () => {
      const at = estonianDate(new Date("2027-06-22T22:30:00Z"));
      expect(errors({ dateFrom: "2027-06-22", dateTo: "2027-06-22" }, at)).toEqual({ dateFrom: "Kuupäev on möödas." });
      expect(errors({ dateFrom: "2027-06-23", dateTo: "2027-06-23" }, at)).toEqual({});
    });

    it("accepts today and a single day", () => {
      expect(errors({ dateFrom: today, dateTo: today })).toEqual({});
    });

    it("rejects yesterday", () => {
      expect(errors({ dateFrom: "2027-05-31" })).toHaveProperty("dateFrom");
    });

    it("rejects a last day before the first", () => {
      expect(errors({ dateTo: "2027-06-11" })).toEqual({ dateTo: "Viimane päev ei saa olla enne esimest." });
    });

    it("allows 30 days after the first and no more", () => {
      expect(errors({ dateTo: "2027-07-12" })).toEqual({});
      expect(Object.keys(errors({ dateTo: "2027-07-13" }))).toEqual(["dateTo"]);
    });
  });
});
