import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { localDate } from "@/lib/pricing";
import { EMPTY_QUERY, parseSearchParams, type SearchQuery } from "@/lib/search/params";
import { HomeSearch } from "./HomeSearch";
import { ResultsPlace } from "./ResultsPlace";
import { SearchFilters } from "./SearchFilters";

const replace = vi.fn();
const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace, push }) }));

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

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.clearAllMocks();
});

const TODAY = localDate("2027-03-10");
const LOCATED: SearchQuery = { ...EMPTY_QUERY, point: { lat: 58.38, lng: 26.72 }, selfPickup: true };

const summaries = () => [...container.querySelectorAll("summary")].map((summary) => summary.textContent);

async function type(element: HTMLInputElement, value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(element, value);
    element.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
const submit = () =>
  act(async () => void container.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));

describe("SearchFilters", () => {
  it("replaces the URL, keeping the location and other filters", async () => {
    await render(<SearchFilters query={LOCATED} today={TODAY} />);
    await select("tyyp", "mobile_sauna");
    expect(replace).toHaveBeenLastCalledWith("/otsi?lat=58.38&lng=26.72&tyyp=mobile_sauna&ise=1", { scroll: false });
    await click(control("tarne"));
    expect(replace.mock.lastCall![0]).toContain("tarne=1");
    await click(container.querySelector('[name="sort"][value="hind"]'));
    expect(replace.mock.lastCall![0]).toContain("sort=hind");
  });

  it("says on the buttons what is in use", async () => {
    await render(<SearchFilters query={EMPTY_QUERY} today={TODAY} />);
    expect(summaries()).toEqual(["Kuupäev", "Filtrid", "Järjesta"]);
    await act(async () => root.unmount());
    const query = { ...LOCATED, type: "wood_tub", date: localDate("2027-03-23"), until: localDate("2027-03-24"), sort: "price" } as const;
    await render(<SearchFilters query={query} today={TODAY} />);
    expect(summaries()).toEqual(["23.–24. märts", "Filtrid (2)", "Hinna järgi"]);
  });

  it("is a plain form for the same URL, which works without scripts", async () => {
    const query: SearchQuery = {
      ...LOCATED,
      point: { lat: 58.38, lng: 26.72, countyCode: "EE-79" },
      label: "Tartu",
      type: "jacuzzi",
      date: localDate("2027-03-23"),
      onlyFree: true,
      sort: "distance",
    };
    await render(<SearchFilters query={query} today={TODAY} />);
    const form = container.querySelector("form")!;
    expect(form.getAttribute("action")).toBe("/otsi");
    const sent = new URLSearchParams([...(new FormData(form) as unknown as Iterable<[string, string]>)]);
    expect(parseSearchParams(sent, TODAY)).toEqual(query);
  });

  it("offers nothing that needs a location or a date when there is none", async () => {
    await render(<SearchFilters query={EMPTY_QUERY} today={TODAY} />);
    expect(control<HTMLInputElement>("tarne").disabled).toBe(true);
    expect(control<HTMLInputElement>("vaba").disabled).toBe(true);
    expect(container.querySelector<HTMLInputElement>('[value="kaugus"]')!.disabled).toBe(true);
    expect(container.textContent).toContain("vali asukoht");
  });

  it("puts the date in the URL once it is today or later", async () => {
    await render(<SearchFilters query={EMPTY_QUERY} today={TODAY} />);
    await type(control("kuupaev"), "0002-03-20");
    expect(replace).not.toHaveBeenCalled();
    await type(control("kuupaev"), "2027-03-20");
    expect(replace).toHaveBeenLastCalledWith("/otsi?kuupaev=2027-03-20", { scroll: false });
  });

  it("filters by free", async () => {
    await render(<SearchFilters query={{ ...EMPTY_QUERY, date: localDate("2027-03-20") }} today={TODAY} />);
    await click(control("vaba"));
    expect(replace).toHaveBeenLastCalledWith("/otsi?kuupaev=2027-03-20&vaba=1", { scroll: false });
  });

  it("closes an open panel with its button, Escape and a tap elsewhere", async () => {
    await render(<SearchFilters query={EMPTY_QUERY} today={TODAY} />);
    const panel = container.querySelector("details")!;
    const closes = async (act_: () => unknown) => {
      panel.open = true;
      await act_();
      return !panel.open;
    };
    expect(await closes(submit)).toBe(true);
    expect(await closes(() => control<HTMLElement>("kuupaev").dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })))).toBe(true);
    expect(document.activeElement).toBe(panel.querySelector("summary"));
    expect(await closes(() => document.body.dispatchEvent(new Event("pointerdown", { bubbles: true })))).toBe(true);
    expect(await closes(() => control<HTMLElement>("kuupaev").dispatchEvent(new Event("pointerdown", { bubbles: true })))).toBe(false);
  });
});

describe("HomeSearch", () => {
  const placeInput = () => container.querySelector<HTMLInputElement>('[role="combobox"]')!;

  it("opens the results for the place, the days and the kind", async () => {
    await render(<HomeSearch />);
    await type(placeInput(), "Tartu");
    await type(control("kuupaev"), "2099-03-20");
    await type(control("kuni"), "2099-03-21");
    await click(container.querySelector('[name="tyyp"][value="electric"]'));
    await submit();
    expect(Object.fromEntries(new URL(push.mock.lastCall![0], "https://x.test").searchParams)).toEqual({
      asukoht: "Tartu",
      lat: "58.38",
      lng: "26.722",
      mk: "EE-79",
      tyyp: "electric",
      kuupaev: "2099-03-20",
      kuni: "2099-03-21",
    });
  });

  it("shows every company when nothing is filled in", async () => {
    await render(<HomeSearch />);
    await submit();
    expect(push).toHaveBeenCalledExactlyOnceWith("/otsi");
  });

  it("waits while the text is not a place yet", async () => {
    await render(<HomeSearch />);
    await type(placeInput(), "Xy");
    await submit();
    expect(push).not.toHaveBeenCalled();
    expect(container.textContent).toContain("ei leidnud");
  });

  it("never sends the typed address as a form field", async () => {
    await render(<HomeSearch />);
    expect(placeInput().name).toBe("");
  });
});

describe("ResultsPlace", () => {
  it("keeps the filters for a new place, and drops the place when the field is emptied", async () => {
    await render(<ResultsPlace query={{ ...LOCATED, label: "Elva" }} />);
    const input = container.querySelector<HTMLInputElement>('[role="combobox"]')!;
    expect(input.value).toBe("Elva");
    await type(input, "Tartu");
    await submit();
    expect(push).toHaveBeenCalledExactlyOnceWith("/otsi?asukoht=Tartu&lat=58.38&lng=26.722&mk=EE-79&ise=1");
    await type(input, "");
    await submit();
    expect(push).toHaveBeenLastCalledWith("/otsi?ise=1");
  });
});
