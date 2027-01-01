import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { fixtureCompany } from "@/lib/directory/fixtures";
import { parseLocalDate, type PriceDisplay } from "@/lib/pricing";
import { CompanyCard, type CompanyCardProps } from "./CompanyCard";

const ASK: PriceDisplay = { kind: "ask", reason: "NO_PRICE" };

function render(props: Partial<CompanyCardProps> = {}) {
  const element = document.createElement("div");
  element.innerHTML = renderToStaticMarkup(<CompanyCard company={fixtureCompany("a")} price={ASK} {...props} />);
  return element;
}

describe("CompanyCard", () => {
  it("links to the company page", () => {
    expect(render().querySelector("a")?.getAttribute("href")).toBe("/rendifirma/a");
  });

  it("shows a public price with its source and date, without linking the source", () => {
    const card = render({
      price: {
        kind: "from",
        amount: 8950,
        source: "https://www.example.invalid/hinnad",
        checkedAt: parseLocalDate("2027-01-15")!,
      },
    });
    expect(card.textContent).toContain("alates 89,50\u00a0€");
    expect(card.textContent).toContain("Allikas: example.invalid, kontrollitud 15.01.2027");
    expect(card.querySelectorAll("a")).toHaveLength(1);
  });

  it("asks for the price when there is none", () => {
    expect(render().textContent).toContain("Küsi hinda");
  });

  it("shows distance and delivery only when a location is known", () => {
    expect(render().textContent).not.toContain("linnulennult");
    const card = render({ distanceKm: 12.4, covered: false });
    expect(card.textContent).toContain("12 km linnulennult");
    expect(card.textContent).toContain("Siia ei too");
  });

  it("says where the data is from", () => {
    expect(render().textContent).toContain("Avalikest allikatest");
    expect(render({ company: fixtureCompany("a", { verified: true }) }).textContent).toContain("Andmed kinnitatud");
  });

  it("shows the total with its breakdown and keeps the dates in the link", () => {
    const line = { kind: "rental_day", labelKey: "pricing.line.weekdayDay", params: { date: "2027-06-07" } } as const;
    const card = render({
      href: "/rendifirma/a?kuupaev=2027-06-07",
      estimate: {
        type: "wood_tub",
        name: "Tünn",
        from: 9000,
        mode: "delivery",
        result: {
          ok: true,
          days: 1,
          quote: { lines: [{ ...line, quantity: 1, unitAmount: 9000, total: 9000 }], total: 9000, appliedRuleIds: [] },
        },
      },
    });
    expect(card.textContent).toContain("90\u00a0€hinnang koos tarnega");
    expect(card.textContent).toContain("Tööpäev 07.06.2027");
    expect(card.querySelector("a")?.getAttribute("href")).toBe("/rendifirma/a?kuupaev=2027-06-07");
  });

  it("says why there is no total", () => {
    const estimate = { type: "wood_tub", name: "Tünn", from: 9000, mode: "delivery" } as const;
    const card = render({ estimate: { ...estimate, result: { ok: false, reason: "OUTSIDE_AREA" } } });
    expect(card.textContent).toContain("Ettevõte sinna tünni ei too.");
    expect(card.textContent).not.toContain("hinnang");
  });

  it("stands in the same drawing for every company without a photo, and shows a photo instead", () => {
    const drawing = (slug: string) => render({ company: fixtureCompany(slug) }).querySelector("svg")!.innerHTML;
    expect(drawing("a")).toBe(drawing("b"));
    const photo = render({ company: fixtureCompany("a", { photo: "/p.webp" }) });
    expect(photo.querySelector("img")?.getAttribute("src")).toBe("/p.webp");
    expect(photo.querySelector("svg")).toBeNull();
  });
});
