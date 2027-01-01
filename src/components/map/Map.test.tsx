import L from "leaflet";
import { act, Activity } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import EstoniaMap from "./Map";
import LeafletMap from "./LeafletMap";
import type { MapProps } from "./types";

// No canvas or tile server in jsdom: the base layer is replaced by an empty grid layer.
vi.mock("protomaps-leaflet", async (original) => ({ ...(await original<object>()), leafletLayer: () => new L.GridLayer() }));
vi.mock("pmtiles", () => ({
  PMTiles: class {
    getHeader = async () => ({ maxZoom: 14 });
  },
}));

const MARKERS = [
  { id: "a", name: "Tallinna firma", lat: 59.437, lng: 24.7536, label: "<b>80 €</b>" },
  { id: "b", name: "Tartu firma", lat: 58.378, lng: 26.729 },
];

let root: Root;
let container: HTMLElement;

async function render(props: Partial<MapProps> = {}) {
  container = document.body.appendChild(document.createElement("div"));
  root = createRoot(container);
  await act(async () => root.render(<LeafletMap tilesUrl="/tiles/test.pmtiles" markers={MARKERS} {...props} />));
}

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  // jsdom has no layout; give the map a size so that fitting bounds is meaningful.
  Object.defineProperty(HTMLElement.prototype, "clientWidth", { configurable: true, value: 800 });
  Object.defineProperty(HTMLElement.prototype, "clientHeight", { configurable: true, value: 600 });
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

const marker = (name: string) => container.querySelector<HTMLElement>(`.leaflet-marker-icon[title="${name}"]`)!;

describe("map component", () => {
  it("shows the OpenStreetMap and Protomaps attribution", async () => {
    await render();
    const attribution = container.querySelector(".leaflet-control-attribution")!;
    expect(attribution.textContent).toContain("© OpenStreetMap contributors");
    expect(attribution.textContent).toContain("Protomaps");
    expect(attribution.querySelector('a[href="https://www.openstreetmap.org/copyright"]')).not.toBeNull();
  });

  it("calls onSelect with the company id when a marker is clicked", async () => {
    const onSelect = vi.fn();
    await render({ onSelect });
    await act(async () => {
      marker("Tartu firma").firstElementChild!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(onSelect).toHaveBeenCalledExactlyOnceWith("b");
  });

  it("renders a label as text, not HTML, and marks the selected company", async () => {
    await render({ selectedId: "a" });
    const icon = marker("Tallinna firma").firstElementChild!;
    expect(icon.textContent).toBe("<b>80 €</b>");
    expect(icon.querySelector("b")).toBeNull();
    expect(icon.className).toContain("--selected");
  });

  it("fits the view to markers and overlays, without zooming in too far", async () => {
    const fitBounds = vi.spyOn(L.Map.prototype, "fitBounds");
    await render({ overlay: { type: "circle", center: MARKERS[1], radiusKm: 50 } });
    const [bounds, options] = fitBounds.mock.lastCall!;
    for (const { lat, lng } of MARKERS) expect((bounds as L.LatLngBounds).contains([lat, lng])).toBe(true);
    expect((bounds as L.LatLngBounds).getEast()).toBeGreaterThan(27.4); // 50 km east of Tartu
    expect(options).toMatchObject({ maxZoom: 13 });
    fitBounds.mockRestore();
  });

  it("leaves nothing in the map reachable with the keyboard", async () => {
    await render();
    const focusable = container.querySelectorAll('a[href], button, [tabindex]:not([tabindex="-1"])');
    expect(focusable.length).toBeGreaterThan(0);
    for (const element of focusable) expect(element.getAttribute("tabindex")).toBe("-1");
  });

  it("comes back after Next.js has hidden its page and shown it again", async () => {
    container = document.body.appendChild(document.createElement("div"));
    root = createRoot(container);
    const show = (mode: "visible" | "hidden") =>
      act(async () =>
        root.render(
          <Activity mode={mode}>
            <h1>Page</h1>
            <EstoniaMap tilesUrl="/tiles/test.pmtiles" markers={MARKERS} />
          </Activity>,
        ),
      );
    await show("visible");
    await vi.waitFor(() => expect(marker("Tartu firma")).not.toBeNull());
    await show("hidden");
    await show("visible");
    await vi.waitFor(() => expect(marker("Tartu firma")).not.toBeNull());
    expect(container.querySelector("h1")).not.toBeNull();
  });
});
