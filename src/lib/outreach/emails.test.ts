import { describe, expect, it } from "vitest";
import { defaultPersonal, invitationEmail, monthName, statsEmail } from "./emails";

const ref = {
  companyName: "Acme\nTünnid",
  pageUrl: "https://tubdays.com/rendifirma/acme",
  claimUrl: "https://tubdays.com/noua/acme",
  optOutUrl: "https://tubdays.com/loobu?firma=c1&s=x",
  contact: "info@tubdays.com",
};

describe("invitation", () => {
  it("carries the page, claim link, removal, sender and opt-out", () => {
    const { subject, text } = invitationEmail(ref, `  ${defaultPersonal(ref.companyName)} \n`);
    expect(subject).toBe("Teie ettevõte on portaalis TubDays: Acme Tünnid");
    for (const part of [ref.pageUrl, ref.claimUrl, ref.optOutUrl, "eemaldada", "Saatja: TubDays (tubdays.com)", ref.contact]) {
      expect(text).toContain(part);
    }
  });

  it("uses the edited personal part", () => {
    expect(invitationEmail(ref, "Tere päevast, Mari!").text).toContain("Tere päevast, Mari!");
  });
});

describe("statistics", () => {
  it("names the month and lists every count with the dashboard and off links", () => {
    expect(monthName("2027-05")).toBe("mai 2027");
    const { subject, text } = statsEmail({
      companyName: "Acme",
      month: "2027-05",
      counts: [
        { type: "view", count: 7 },
        { type: "website_click", count: 0 },
        { type: "inquiry", count: 2 },
      ],
      dashboardUrl: "https://tubdays.com/minu/acme",
      offUrl: "https://tubdays.com/loobu?firma=c1&kasutaja=u1&s=x",
      contact: "info@tubdays.com",
    });
    expect(subject).toBe("Acme: mai 2027 kokkuvõte");
    expect(text).toContain("Lehe vaatamised: 7\nKodulehe klikid: 0\nPäringud: 2");
    expect(text).toContain("https://tubdays.com/minu/acme");
    expect(text).toContain("https://tubdays.com/loobu?firma=c1&kasutaja=u1&s=x");
  });
});
