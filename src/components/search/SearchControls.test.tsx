import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { localDate } from "@/lib/pricing";
import { EMPTY_QUERY, type SearchQuery } from "@/lib/search/params";
import { MapPanel, WIDE_SCREEN } from "./MapPanel";
import { SearchFilters } from "./SearchFilters";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));
vi.mock("@/components/map/Map", () => ({ default: () => <div data-testid="map" /> }));

let root: Root;
let container: HTMLElement;

async function render(element: ReactNode) {
  container = document.body.appendChild(document.createElement("div"));
  root = createRoot(container);
  await act(async () => root.render(element));
}

const control = <T,>(name: string) => container.querySelector(`[name="${name}"]`) as unknown as T;
const click = (element: unknown) => act(async () => (element as HTMLElement).click());
async function select(name: string, value: string) {
  const element = control<HTMLSelectElement>(name);
  await act(async () => {
    element.value = value;
    element.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

function screen(wide: boolean) {
  const matchMedia = vi.fn((media: string) => ({
    matches: wide && media === WIDE_SCREEN,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  vi.stubGlobal("matchMedia", matchMedia);
}

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const TODAY = localDate("2027-03-10");
const LOCATED: SearchQuery = { ...EMPTY_QUERY, point: { lat: 58.38, lng: 26.72 }, selfPickup: true };

describe("SearchFilters", () => {
  it("replaces the URL, keeping the location and other filters", async () => {
    await render(<SearchFilters query={LOCATED} today={TODAY} />);
    await select("type", "sauna");
    expect(replace).toHaveBeenLastCalledWith("/otsi?lat=58.38&lng=26.72&tyyp=sauna&ise=1", { scroll: false });
    await click(control("delivers"));
    expect(replace.mock.lastCall![0]).toContain("tarne=1");
    await select("sort", "price");
    expect(replace.mock.lastCall![0]).toContain("sort=hind");
  });

  it("offers nothing that needs a location when there is none", async () => {
    await render(<SearchFilters query={EMPTY_QUERY} today={TODAY} />);
    expect(control<HTMLInputElement>("delivers").disabled).toBe(true);
    expect(container.querySelector<HTMLOptionElement>('option[value="distance"]')!.disabled).toBe(true);
    expect(container.textContent).toContain("vali asukoht");
  });
});

describe("SearchFilters dates", () => {
  async function type(name: string, value: string) {
    const element = control<HTMLInputElement>(name);
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(element, value);
      element.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }

  it("shows the filter and the last day only with a date", async () => {
    await render(<SearchFilters query={EMPTY_QUERY} today={TODAY} />);
    expect(control("onlyFree")).toBeNull();
    expect(control("until")).toBeNull();
  });

  it("puts the date in the URL once it is today or later", async () => {
    await render(<SearchFilters query={EMPTY_QUERY} today={TODAY} />);
    await type("date", "0002-03-20");
    expect(replace).not.toHaveBeenCalled();
    await type("date", "2027-03-20");
    expect(replace).toHaveBeenLastCalledWith("/otsi?kuupaev=2027-03-20", { scroll: false });
  });

  it("filters by free", async () => {
    await render(<SearchFilters query={{ ...EMPTY_QUERY, date: localDate("2027-03-20") }} today={TODAY} />);
    await click(control("onlyFree"));
    expect(replace).toHaveBeenLastCalledWith("/otsi?kuupaev=2027-03-20&vaba=1", { scroll: false });
  });
});

describe("MapPanel", () => {
  const map = () => container.querySelector('[data-testid="map"]');

  it("renders the map on a narrow screen only when asked", async () => {
    screen(false);
    await render(<MapPanel tilesUrl="/tiles/test.pmtiles" />);
    const button = container.querySelector("button")!;
    expect(map()).toBeNull();
    expect(button.getAttribute("aria-expanded")).toBe("false");

    await click(button);
    expect(map()).not.toBeNull();
    expect(button.getAttribute("aria-expanded")).toBe("true");

    await click(button);
    expect(map()).toBeNull();
  });

  it("renders the map at once on a wide screen", async () => {
    screen(true);
    await render(<MapPanel tilesUrl="/tiles/test.pmtiles" />);
    expect(map()).not.toBeNull();
  });
});
