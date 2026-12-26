import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Footer } from "./Footer";

describe("Footer", () => {
  it("links to the ranking, terms and privacy pages", () => {
    const html = renderToStaticMarkup(<Footer />);
    for (const path of ["/kuidas-jarjestame", "/tingimused", "/privaatsus"]) expect(html).toContain(`href="${path}"`);
  });
});
