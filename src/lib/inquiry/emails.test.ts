import { describe, expect, it } from "vitest";
import { localDate } from "@/lib/pricing";
import { companyEmail, confirmationEmail } from "./emails";
import type { Inquiry } from "./types";

const inquiry: Inquiry = {
  dateFrom: localDate("2027-06-12"),
  dateTo: localDate("2027-06-13"),
  place: "Tartu, Riia 1",
  productType: "wood_tub",
  people: 6,
  message: "Vaadake https://spam.example/x",
  name: "Mari Maasikas",
  email: "mari@example.com",
  phone: "+372 5000 0001",
};
const company = { companyName: "Test Tünnirent", companyUrl: "https://tubdays.com/rendifirma/test" };

describe("companyEmail", () => {
  it("carries every field and says how to stop", () => {
    const email = companyEmail(inquiry, company, "info@tubdays.com");
    expect(email.subject).toBe("Uus päring: 12.06.2027 – 13.06.2027, Tartu, Riia 1");
    for (const part of [
      "12.06.2027 – 13.06.2027",
      "Koht: Tartu, Riia 1",
      "Toode: Puuküttega tünn",
      "Inimesi: 6",
      "Nimi: Mari Maasikas",
      "E-post: mari@example.com",
      "Telefon: +372 5000 0001",
      "Vaadake https://spam.example/x",
      company.companyUrl,
      "info@tubdays.com",
    ]) {
      expect(email.text).toContain(part);
    }
  });

  it("has no line for what was left empty", () => {
    const empty = { ...inquiry, productType: null, people: null, message: null, phone: null };
    const { text } = companyEmail(empty, company, "info@tubdays.com");
    expect(text).not.toMatch(/Toode:|Inimesi:|Telefon:|Sõnum|null/);
  });

  it("shows one date for a single day", () => {
    const { subject } = companyEmail({ ...inquiry, dateTo: inquiry.dateFrom }, company, "info@tubdays.com");
    expect(subject).toBe("Uus päring: 12.06.2027, Tartu, Riia 1");
  });
});

describe("confirmationEmail", () => {
  it("carries only the company, dates, place and product", () => {
    const { subject, text } = confirmationEmail(inquiry, company);
    expect(subject).toBe("Teie päring on saadetud: Test Tünnirent");
    for (const part of ["12.06.2027 – 13.06.2027", "Tartu, Riia 1", "Puuküttega tünn", company.companyUrl]) {
      expect(text).toContain(part);
    }
    for (const part of ["spam.example", "Mari", "mari@example.com", "5000 0001", "Inimesi"]) {
      expect(text).not.toContain(part);
    }
  });

  it.each(["http://spam.example", "www.spam.ee", "spam.example/buy", "x@spam.ru"])(
    "does not let the place become a link (%s)",
    (place) => {
      const { text } = confirmationEmail({ ...inquiry, place }, company);
      const line = text.split("\n").find((l) => l.startsWith("Koht:"))!;
      expect(line).not.toMatch(/:\/\/|@|\.\p{L}/u);
    },
  );
});
