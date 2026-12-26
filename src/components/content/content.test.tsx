import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GUIDES } from "@/content/guides";
import { fixtureCompany } from "@/lib/directory/fixtures";
import { parseLocalDate } from "@/lib/pricing";
import { GuidePage } from "./GuidePage";
import { ProductPage } from "./ProductPage";

const now = parseLocalDate("2027-08-01")!;
const electric = fixtureCompany("elekter", { products: [{ type: "electric_tub", name: "Tünn" }] });

describe("ProductPage", () => {
  it("lists the matching companies with breadcrumbs, JSON-LD and FAQ", () => {
    const html = renderToStaticMarkup(<ProductPage page="electricTub" companies={[electric]} now={now} />);
    expect(html).toContain('href="/rendifirma/elekter"');
    expect(html).toContain('aria-label="breadcrumb"');
    for (const type of ["BreadcrumbList", "ItemList", "FAQPage"]) expect(html).toContain(type);
    expect(html).toContain("https://tubdays.com/elektriline-mullivann");
    expect(html).not.toContain("tynni-rent/");
    expect(html).not.toContain("kuni");
  });

  it("says when nobody offers the product", () => {
    const html = renderToStaticMarkup(<ProductPage page="mobileSauna" companies={[electric]} now={now} />);
    expect(html).toContain("ei paku veel ükski rendifirma");
    expect(html).not.toContain("/rendifirma/");
    expect(html).not.toContain("ItemList");
  });
});

describe("GuidePage", () => {
  const guide = GUIDES.find((g) => g.body.some((block) => "gap" in block))!;

  it("marks a draft and its gaps", () => {
    const html = renderToStaticMarkup(<GuidePage guide={{ ...guide, published: false }} />);
    expect(html).toContain("Mustand.");
    expect(html).toContain("[Täida: ");
  });

  it("does not mark a published guide", () => {
    const html = renderToStaticMarkup(<GuidePage guide={{ ...guide, published: true, body: [] }} />);
    expect(html).not.toContain("Mustand.");
    expect(html).toContain("BreadcrumbList");
  });
});
