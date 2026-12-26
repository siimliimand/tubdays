import { describe, expect, it } from "vitest";
import { parseRange, resolveRange } from "./range";

describe("parseRange", () => {
  it("parses closed, open-ended and suffix ranges", () => {
    expect(parseRange("bytes=0-16383")).toEqual({ offset: 0, length: 16384 });
    expect(parseRange("bytes=5-5")).toEqual({ offset: 5, length: 1 });
    expect(parseRange("bytes=100-")).toEqual({ offset: 100 });
    expect(parseRange("bytes=-500")).toEqual({ suffix: 500 });
  });

  it.each([null, "", "bytes=-", "bytes=9-1", "bytes=0-1,4-5", "items=0-1", "bytes=a-b"])("ignores %s", (header) => {
    expect(parseRange(header)).toBeNull();
  });
});

describe("resolveRange", () => {
  it("clamps to the file size", () => {
    expect(resolveRange({ offset: 0, length: 16384 }, 100)).toEqual({ start: 0, end: 99 });
    expect(resolveRange({ offset: 99 }, 100)).toEqual({ start: 99, end: 99 });
    expect(resolveRange({ suffix: 10 }, 100)).toEqual({ start: 90, end: 99 });
    expect(resolveRange({ suffix: 500 }, 100)).toEqual({ start: 0, end: 99 });
  });

  it("rejects ranges outside the file", () => {
    expect(resolveRange({ offset: 100, length: 1 }, 100)).toBeNull();
    expect(resolveRange({ suffix: 0 }, 100)).toBeNull();
    expect(resolveRange({ offset: 0 }, 0)).toBeNull();
  });
});
