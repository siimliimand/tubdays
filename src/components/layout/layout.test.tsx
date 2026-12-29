import ForCompaniesPage from "@/app/firmadele/page";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Footer } from "./Footer";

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
