import { describe, expect, it } from "vitest";
import { wallToUtc } from "@/lib/availability";
import { clashEmail, eventWhen } from "./email";

/** Estonian wall-clock time as epoch ms. */
const at = (wall: string) => wallToUtc(Date.parse(`${wall}Z`));

const ref = {
  companyName: "Test\nTünnirent",
  unitName: "Suur tünn",
  startDate: "2027-06-12",
  endDate: "2027-06-13",
  dashboardUrl: "https://tubdays.com/minu/test",
  contact: "info@tubdays.com",
  events: [{ calendar: "Google\ntest", start: at("2027-06-12T00:00"), end: at("2027-06-13T00:00") }],
};

describe("clashEmail", () => {
  it("names the tub, the days and where to act", () => {
    const { subject, text } = clashEmail(ref);
    expect(subject).toBe("Test Tünnirent: broneering kattub kalendriga 12.06.2027");
    expect(text).toContain("Suur tünn, 12.06.2027–13.06.2027");
    expect(text).toContain("https://tubdays.com/minu/test");
    expect(text).toContain("info@tubdays.com");
    expect(text).toContain("Kirje teie kalendris „Google test“: 12.06.2027 (kogu päev)");
    expect(text).not.toMatch(/\{\w+\}/);
  });
});

describe("eventWhen", () => {
  const when = (from: string, to: string) => eventWhen({ calendar: "", start: at(from), end: at(to) });

  it("shows whole days without the day the event ends on", () => {
    expect(when("2027-10-30T00:00", "2027-11-02T00:00")).toBe("30.10.2027–01.11.2027 (kogu päev)");
  });

  it("shows the hours of a timed event", () => {
    expect(when("2027-06-12T15:00", "2027-06-12T18:00")).toBe("12.06.2027 kell 15:00–18:00");
    expect(when("2027-06-12T15:00", "2027-06-13T10:00")).toBe("12.06.2027 kell 15:00 – 13.06.2027 kell 10:00");
  });
});
