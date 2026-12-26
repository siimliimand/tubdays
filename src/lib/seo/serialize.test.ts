import { describe, expect, it } from "vitest";
import { serializeJsonLd } from "./serialize";

describe("serializeJsonLd", () => {
  it("can't be used to close the script tag", () => {
    const data = { name: "</script><script>alert(1)</script>" };
    const out = serializeJsonLd(data);
    expect(out).not.toContain("</script>");
    expect(out).not.toMatch(/[<>]/);
    expect(JSON.parse(out)).toEqual(data);
  });

  it("escapes ampersands and line separators without changing the value", () => {
    const data = { name: "A & B\u2028C\u2029D <!--" };
    const out = serializeJsonLd(data);
    expect(out).toBe('{"name":"A \\u0026 B\\u2028C\\u2029D \\u003c!--"}');
    expect(JSON.parse(out)).toEqual(data);
  });
});
