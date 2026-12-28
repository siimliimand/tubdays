import { describe, expect, it } from "vitest";
import { clashEmail } from "./email";

const ref = {
  companyName: "Test\nTünnirent",
  unitName: "Suur tünn",
  startDate: "2027-06-12",
  endDate: "2027-06-13",
  dashboardUrl: "https://tubdays.com/minu/test",
  contact: "info@tubdays.com",
};

describe("clashEmail", () => {
  it("names the tub, the days and where to act", () => {
    const { subject, text } = clashEmail(ref);
    expect(subject).toBe("Test Tünnirent: broneering kattub kalendriga 12.06.2027");
    expect(text).toContain("Suur tünn, 12.06.2027–13.06.2027");
    expect(text).toContain("https://tubdays.com/minu/test");
    expect(text).toContain("info@tubdays.com");
    expect(text).not.toMatch(/\{\w+\}/);
  });
});
