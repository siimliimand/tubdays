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
    expect(render().textContent).toContain("Hind küsi ettevõttelt");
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

  it("shows an estimate with its breakdown and links to the prefilled calculator", () => {
    const line = { kind: "rental_day", labelKey: "pricing.line.weekdayDay", params: { date: "2027-06-07" } } as const;
    const card = render({
      estimate: {
        name: "Tünn",
        from: 9000,
        mode: "delivery",
        href: "/rendifirma/a?kuupaev=2027-06-07",
        result: {
          ok: true,
          days: 1,
          quote: { lines: [{ ...line, quantity: 1, unitAmount: 9000, total: 9000 }], total: 9000, appliedRuleIds: [] },
        },
      },
    });
    expect(card.textContent).toContain("Hinnanguline kogusumma 90\u00a0€");
    expect(card.textContent).toContain("Tööpäev 07.06.2027");
    expect(card.querySelector("a")?.getAttribute("href")).toBe("/rendifirma/a?kuupaev=2027-06-07");
  });

  it("says why there is no total", () => {
    const estimate = { name: "Tünn", from: 9000, mode: "delivery", href: "/rendifirma/a" } as const;
    const card = render({ estimate: { ...estimate, result: { ok: false, reason: "OUTSIDE_AREA" } } });
    expect(card.textContent).toContain("Ettevõte sinna tünni ei too.");
    expect(card.textContent).not.toContain("kogusumma");
  });
});
