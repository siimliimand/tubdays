import { describe, expect, it } from "vitest";
import { buildLlmsTxt } from "./llms";

const input = { baseUrl: "https://example.ee", siteName: "Portaal", summary: "Tünnirendi firmad Eestis." };
const town = (i: number) => ({ title: `Linn ${i}`, path: `/tynni-rent/linn-${i}`, description: `Rendifirmad ${i}.` });

describe("buildLlmsTxt", () => {
  it("has a title, summary and linked sections", () => {
    const txt = buildLlmsTxt({
      ...input,
      towns: [town(1)],
      priceGuide: { title: "Hinnad", path: "/tynni-rendi-hinnad", description: "Hinnaülevaade." },
      ranking: { title: "Järjestus", path: "/kuidas-jarjestame", description: "Järjestamise selgitus." },
    });
    expect(txt).toBe(
      [
        "# Portaal",
        "> Tünnirendi firmad Eestis.",
        "## Linnad ja piirkonnad",
        "- [Linn 1](https://example.ee/tynni-rent/linn-1): Rendifirmad 1.",
        "## Hinnad ja järjestamine",
        "- [Hinnad](https://example.ee/tynni-rendi-hinnad): Hinnaülevaade.\n" +
          "- [Järjestus](https://example.ee/kuidas-jarjestame): Järjestamise selgitus.",
      ].join("\n\n") + "\n",
    );
  });

  it("lists every town", () => {
    const txt = buildLlmsTxt({ ...input, towns: Array.from({ length: 20 }, (_, i) => town(i)) });
    expect(txt.match(/^- \[Linn \d+\]\(https:\/\/example\.ee\/tynni-rent\/linn-\d+\)/gm)).toHaveLength(20);
    expect(txt).not.toContain("## API");
  });

  it("keeps data on its own line", () => {
    const txt = buildLlmsTxt({ ...input, towns: [{ title: "A]\n# B", path: "/a", description: "x\n\n## y" }] });
    expect(txt).toContain("- [A\\] # B](https://example.ee/a): x ## y\n");
  });
});
