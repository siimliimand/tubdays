import { act, StrictMode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { TrackView } from ".";

let root: Root;
let container: HTMLElement;
const fetchMock = vi.fn<typeof fetch>();

const render = (slug: string) =>
  act(async () =>
    root.render(
      <StrictMode>
        <TrackView slug={slug} from={`/rendifirma/${slug}?asukoht=Keila`} />
      </StrictMode>,
    ),
  );

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});
beforeEach(() => {
  container = document.body.appendChild(document.createElement("div"));
  root = createRoot(container);
  fetchMock.mockReset().mockRejectedValue(new TypeError("offline"));
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

describe("TrackView", () => {
  it("sends one view per page, however often it renders, and shows nothing", async () => {
    await render("acme");
    await render("acme");
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith("/api/companies/acme/view", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: '{"from":"/rendifirma/acme"}',
      keepalive: true,
    });
    expect(container.innerHTML).toBe("");
  });

  it("counts the next company", async () => {
    await render("acme");
    await render("other");
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "/api/companies/acme/view",
      "/api/companies/other/view",
    ]);
  });
});
