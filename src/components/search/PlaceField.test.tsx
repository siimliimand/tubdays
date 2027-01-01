import { act, createRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Place } from "@/lib/search/places";
import { PlaceField, TYPING_PAUSE_MS, type PlaceFieldHandle } from "./PlaceField";

const onChoose = vi.fn<(place?: Place) => void>();
const handle = createRef<PlaceFieldHandle>();

const SUGGESTIONS = [
  { label: "Rüütli tn 1, Tartu linn", lat: 58.3805236, lng: 26.7219512, settlement: "Tartu linn", countyCode: "EE-79" },
  { label: "Rüütli tn 1, Pärnu linn", lat: 58.3851, lng: 24.4968, settlement: "Pärnu linn", countyCode: "EE-68" },
];

const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>();
const answer = (body: object, status = 200) => fetchMock.mockImplementation(async () => Response.json(body, { status }));

let root: Root;
let container: HTMLElement;

const input = () => container.querySelector<HTMLInputElement>('[role="combobox"]')!;
const options = () => [...container.querySelectorAll('[role="option"]')];
const status = () => container.querySelector('[role="status"]')!.textContent;
const texts = () => options().map((option) => option.textContent);
const DEVICE = "Kasuta minu asukohta";

async function render(place?: Place) {
  container = document.body.appendChild(document.createElement("div"));
  root = createRoot(container);
  await act(async () => root.render(<PlaceField handle={handle} place={place} onChoose={onChoose} />));
}

/** React tracks input values itself, so the value is set through the native setter. */
async function setValue(element: HTMLInputElement, value: string, event: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), "value")!.set!.call(element, value);
    element.dispatchEvent(new Event(event, { bubbles: true }));
  });
}
const type = (value: string) => setValue(input(), value, "input");
const wait = (ms = TYPING_PAUSE_MS) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
const press = (key: string) =>
  act(async () => void input().dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })));
const click = (element: Element) => act(async () => void element.dispatchEvent(new MouseEvent("click", { bubbles: true })));

function geolocation(position: { latitude: number; longitude: number } | "denied") {
  const getCurrentPosition = vi.fn((success: PositionCallback, failure: PositionErrorCallback) => {
    if (position === "denied") failure({ code: 1 } as GeolocationPositionError);
    else success({ coords: position } as GeolocationPosition);
  });
  Object.defineProperty(navigator, "geolocation", { configurable: true, value: { getCurrentPosition } });
  return getCurrentPosition;
}

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", fetchMock);
  answer({ ok: true, suggestions: SUGGESTIONS });
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("towns", () => {
  it("offers the device and the largest towns in the empty field, without asking anyone", async () => {
    const ask = geolocation("denied");
    await render();
    expect(input().getAttribute("aria-expanded")).toBe("false");
    await act(async () => input().focus());
    expect(texts()).toEqual([DEVICE, "Tallinn", "Tartu", "Pärnu", "Narva"]);
    expect(ask).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("finds a town at once, whatever the accents, and without the address service", async () => {
    answer({ ok: false }, 503);
    await render();
    await type("Tar");
    expect(texts()).toEqual(["Tartu"]);
    await type("parnu");
    await wait();
    expect(texts()).toEqual(["Pärnu", "Pärnu rannik"]);
    expect(status()).not.toContain("ei tööta");
    await click(options()[0]);
    expect(onChoose).toHaveBeenLastCalledWith({
      label: "Pärnu",
      point: { lat: expect.any(Number), lng: expect.any(Number), countyCode: "EE-68" },
    });
    expect(input().value).toBe("Pärnu");
  });
});

describe("addresses", () => {
  it("makes one request for text typed without a pause", async () => {
    await render();
    for (let length = 1; length <= 10; length++) {
      await type("Rüütli 1, ".slice(0, length));
      await wait(TYPING_PAUSE_MS - 1);
    }
    expect(fetchMock).not.toHaveBeenCalled();
    await wait(1);
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(new URL(fetchMock.mock.calls[0][0], "https://x.test").searchParams.get("q")).toBe("Rüütli 1,");
    expect(options()).toHaveLength(2);
  });

  it("gives the settlement and a rounded point, never the street", async () => {
    await render();
    await type("Rüütli 1");
    await wait();
    await click(options()[0]);
    expect(onChoose).toHaveBeenLastCalledWith({
      label: "Tartu linn",
      point: { lat: 58.381, lng: 26.722, countyCode: "EE-79" },
    });
    expect(input().value).toBe("Tartu linn");
  });

  it("is used with the keyboard: arrows highlight, Enter chooses", async () => {
    await render();
    await type("Rüütli 1");
    await wait();
    expect(input().getAttribute("aria-expanded")).toBe("true");
    await press("ArrowDown");
    await press("ArrowDown");
    await press("ArrowDown"); // wraps to the first
    await press("ArrowUp"); // and back to the last
    expect(input().getAttribute("aria-activedescendant")).toBe(options()[1].id);
    expect(options()[1].getAttribute("aria-selected")).toBe("true");
    await press("Enter");
    expect(onChoose).toHaveBeenLastCalledWith(expect.objectContaining({ label: "Pärnu linn" }));
    expect(input().getAttribute("aria-expanded")).toBe("false");
  });

  it("closes the list on Escape", async () => {
    await render();
    await type("Rüütli 1");
    await wait();
    await press("Escape");
    expect(input().getAttribute("aria-expanded")).toBe("false");
  });

  it("ignores the answer to text that has since changed", async () => {
    let finish!: (response: Response) => void;
    fetchMock.mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)));
    await render();
    await type("Rüütli 1");
    await wait();
    await type("Rü");
    await act(async () => finish(Response.json({ ok: true, suggestions: SUGGESTIONS })));
    expect(options()).toHaveLength(0);
  });

  it.each([
    [{ ok: false }, 503, "Kirjuta linna nimi"],
    [{ ok: false, reason: "RATE_LIMITED" }, 429, "Liiga palju päringuid"],
    [{ ok: true, suggestions: [] }, 200, "ei leidnud"],
  ])("says what happened for %o", async (body, code, message) => {
    answer(body, code);
    await render();
    await type("Rüütli 1");
    await wait();
    expect(status()).toContain(message);
  });

  it("says so when the request fails", async () => {
    fetchMock.mockRejectedValue(new TypeError("offline"));
    await render();
    await type("Rüütli 1");
    await wait();
    expect(status()).toContain("Kirjuta linna nimi");
  });
});

describe("a place from before", () => {
  const TARTU = { label: "Tartu", point: { lat: 58.38, lng: 26.72 } };

  it("fills the field without a lookup, and is dropped once the text changes", async () => {
    await render(TARTU);
    await wait();
    expect(input().value).toBe("Tartu");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(handle.current!.settle()).toEqual({ place: TARTU });
    await type("Tart");
    expect(onChoose).toHaveBeenCalledExactlyOnceWith(undefined);
  });
});

describe("settle", () => {
  const settle = async () => {
    let result: ReturnType<PlaceFieldHandle["settle"]> | undefined;
    await act(async () => void (result = handle.current!.settle()));
    return result;
  };

  it("lets an empty field through without a place", async () => {
    await render();
    expect(await settle()).toEqual({});
  });

  it("takes a town that was typed out", async () => {
    await render();
    await type("tartu ");
    expect(await settle()).toEqual({ place: expect.objectContaining({ label: "Tartu" }) });
  });

  it("looks up anything else at once and asks to choose", async () => {
    await render();
    await type("Elv");
    await wait();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await settle()).toBeNull();
    expect(fetchMock.mock.lastCall![0]).toBe("/api/address?q=Elv&manual=1");
    expect(options()).toHaveLength(2);
    expect(status()).toContain("Vali koht loendist");
  });
});

describe("the position of the device", () => {
  const useDevice = async () => {
    await act(async () => input().focus());
    await press("ArrowDown");
    await press("Enter");
  };

  it("is asked for only when chosen, and rounded", async () => {
    const ask = geolocation({ latitude: 58.3801234, longitude: 26.7219876 });
    await render();
    await act(async () => input().focus());
    expect(ask).not.toHaveBeenCalled();
    await click(options()[0]);
    expect(onChoose).toHaveBeenCalledExactlyOnceWith({ point: { lat: 58.38, lng: 26.722 } });
    expect(input().value).toBe("Valitud punkt");
  });

  it("leaves the field working when refused", async () => {
    geolocation("denied");
    await render();
    await useDevice();
    expect(onChoose).not.toHaveBeenCalled();
    expect(status()).toContain("Kirjuta aadress");
    await type("Tartu");
    await click(options()[0]);
    expect(onChoose).toHaveBeenCalledOnce();
  });

  it("is not used outside Estonia", async () => {
    geolocation({ latitude: 60.17, longitude: 24.94 });
    await render();
    await useDevice();
    expect(onChoose).not.toHaveBeenCalled();
    expect(status()).toContain("väljaspool Eestit");
  });
});
