import ForCompaniesPage from "@/app/firmadele/page";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Footer } from "./Footer";
import { Header } from "./Header";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

describe("Header", () => {
  it("shows the brand and links to prices, the page for companies and sign-in", () => {
    const html = renderToStaticMarkup(<Header />);
    expect(html).toContain("TubDays");
    for (const path of ["/tynni-rendi-hinnad", "/firmadele", "/sisene"]) expect(html).toContain(`href="${path}"`);
  });
});

describe("Footer", () => {
  it("links to the content, ranking, terms and privacy pages", () => {
    const html = renderToStaticMarkup(<Footer />);
    const paths = ["/puukyttega-tynn", "/elektriline-mullivann", "/haagissaun", "/firmadele"];
    for (const path of [...paths, "/kuidas-jarjestame", "/tingimused", "/privaatsus"]) {
      expect(html).toContain(`href="${path}"`);
    }
  });
});

describe("Page for companies", () => {
  it("links claimed companies to sign-in", () => {
    expect(renderToStaticMarkup(<ForCompaniesPage />)).toContain('href="/sisene"');
  });
});
