// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("src/app/globals.css", "utf8");
const colours: Record<string, string> = {
  white: "#ffffff",
  ...Object.fromEntries([...css.matchAll(/--color-([\w-]+): (#[0-9a-f]{6});/g)].map(([, name, value]) => [name, value])),
};

/** Relative luminance and contrast as WCAG 2 defines them. */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(colours[a]), luminance(colours[b])].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

describe("colours", () => {
  it("measures contrast", () => {
    colours.black = "#000000";
    expect(contrast("white", "black")).toBeCloseTo(21);
  });

  it.each([
    ["ink", "white"],
    ["ink", "tint"],
    ["ink", "free"],
    ["ink", "taken"],
    ["ink", "warn-tint"],
    ["muted", "white"],
    ["muted", "tint"],
    ["muted", "taken"],
    ["link", "white"],
    ["link", "tint"],
    ["link", "warn-tint"],
    ["white", "primary"],
    ["free-ink", "white"],
    ["free-ink", "free"],
    ["warn", "white"],
    ["warn", "warn-tint"],
    ["danger", "white"],
    ["danger", "warn-tint"],
  ])("%s on %s is readable", (text, ground) => {
    expect(contrast(text, ground)).toBeGreaterThanOrEqual(4.5);
  });

  it("draws the edge of a field clearly enough", () => {
    expect(contrast("control", "white")).toBeGreaterThanOrEqual(3);
  });
});
