import { act, StrictMode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { localDate } from "@/lib/pricing/dates";
import { EMPTY_QUERY, type SearchQuery } from "@/lib/search/params";

let root: Root;
let container: HTMLElement;
let SearchMetrics: typeof import("./SearchMetrics").SearchMetrics;
const beacon = vi.fn<(url: string, data: string) => boolean>();

const sent = () => beacon.mock.calls.map(([, data]) => JSON.parse(data));
const query = (extra: Partial<SearchQuery> = {}): SearchQuery => ({ ...EMPTY_QUERY, ...extra });
const date = localDate("2027-07-01");
const point = { lat: 58.38, lng: 26.72 };

const render = (search: SearchQuery, results: (string | undefined)[] = []) =>
  act(async () =>
    root.render(
      <StrictMode>
        <SearchMetrics query={search}>
          <ol>
            {results.map((availability, i) => (
              <li key={i} data-availability={availability}>
                <a href={`#${i}`}>
                  <span>Firma {i}</span>
                </a>
                <p>Kirjeldus</p>
              </li>
            ))}
          </ol>
        </SearchMetrics>
      </StrictMode>,
    ),
  );

const fire = (element: Element, type = "click", button = 0) =>
  act(async () => void element.dispatchEvent(new MouseEvent(type, { bubbles: true, button })));
const nameOf = (i: number) => container.querySelectorAll("li a span")[i];

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});
beforeEach(async () => {
  // A new module per test, as after a page load.
  vi.resetModules();
  ({ SearchMetrics } = await import("./SearchMetrics"));
  container = document.body.appendChild(document.createElement("div"));
  root = createRoot(container);
  beacon.mockReset().mockReturnValue(true);
  Object.defineProperty(navigator, "sendBeacon", { value: beacon, configurable: true });
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

describe("SearchMetrics", () => {
  it("counts a dated search once, with what was shown", async () => {
    await render(query({ date, point }), ["free", "free", "booked", "unknown"]);
    expect(beacon).toHaveBeenCalledOnce();
    expect(beacon.mock.calls[0][0]).toBe("/api/metrics");
    expect(sent()).toEqual([{ kind: "search", dated: true, located: true, shown: { free: 2, booked: 1, unknown: 1 } }]);
  });

  it("does not count again for a new sort order, or when going back to a search", async () => {
    await render(query({ date }), ["free"]);
    await render(query({ date, sort: "price" }), ["free"]);
    await render(query({ date, point }), ["free"]);
    await render(query({ date }), ["free"]);
    expect(sent().map((body) => body.located)).toEqual([false, true]);
  });

  it("counts no results for a search without a date", async () => {
    await render(query({ point }), [undefined]);
    await fire(nameOf(0));
    expect(sent()).toEqual([{ kind: "search", dated: false, located: true }]);
  });

  it("is silent without a date or a place", async () => {
    await render(query(), [undefined]);
    expect(beacon).not.toHaveBeenCalled();
  });

  it("counts a click on a result's link by its availability", async () => {
    await render(query({ date }), ["free", "booked"]);
    beacon.mockClear();
    await fire(nameOf(1));
    await fire(nameOf(0), "auxclick", 1);
    await fire(nameOf(0), "auxclick", 2);
    await fire(container.querySelector("li p")!);
    expect(sent()).toEqual([
      { kind: "click", availability: "booked" },
      { kind: "click", availability: "free" },
    ]);
  });

  it("stays out of the way when the beacon fails", async () => {
    beacon.mockImplementation(() => {
      throw new TypeError("refused");
    });
    await render(query({ date }), ["free"]);
    await fire(nameOf(0));
    expect(nameOf(0).textContent).toBe("Firma 0");
  });
});
