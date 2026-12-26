import { describe, expect, it } from "vitest";
import { offPath, readOffLink, type LinkParams, type LinkTarget } from "./links";

const key = "test-key-not-a-secret";
const optOut: LinkTarget = { kind: "optOut", companyId: "c1" };
const statsOff: LinkTarget = { kind: "statsOff", companyId: "c1", userId: "u1" };

async function params(target: LinkTarget): Promise<LinkParams> {
  return Object.fromEntries(new URL(await offPath(key, target), "https://portal.example").searchParams);
}

describe("signed links", () => {
  it.each([optOut, statsOff])("reads back $kind", async (target) => {
    expect((await offPath(key, target)).startsWith("/loobu?")).toBe(true);
    expect(await readOffLink(key, await params(target))).toEqual(target);
  });

  it("refuses an altered link", async () => {
    const link = await params(statsOff);
    const signature = link.s as string;
    const flipped = (signature[0] === "A" ? "B" : "A") + signature.slice(1);
    for (const altered of [
      { ...link, firma: "c2" },
      { ...link, kasutaja: "u2" },
      // Turning a statistics link into an objection, and the other way round.
      { firma: link.firma, s: link.s },
      { ...(await params(optOut)), kasutaja: "u1" },
      { ...link, s: flipped },
      { ...link, s: "not base64!" },
      { ...link, s: undefined },
      { ...link, firma: ["c1", "c1"] },
      { ...link, kasutaja: "" },
    ]) {
      expect(await readOffLink(key, altered)).toBeNull();
    }
  });

  it("refuses a link signed with another key, and any link without a key", async () => {
    const link = await params(optOut);
    expect(await readOffLink("another-key", link)).toBeNull();
    expect(await readOffLink(null, link)).toBeNull();
  });
});
