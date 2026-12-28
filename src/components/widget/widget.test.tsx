import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { CopyField } from "./CopyField";
import { FrameHeight } from "./FrameHeight";

let root: Root;
let container: HTMLElement;

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});
beforeEach(() => {
  container = document.body.appendChild(document.createElement("div"));
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

const render = (node: React.ReactNode) => act(async () => root.render(node));

describe("FrameHeight", () => {
  let resize: () => void;
  const disconnect = vi.fn();

  beforeEach(() => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(callback: () => void) {
          resize = callback;
        }
        observe = () => resize();
        disconnect = disconnect;
      },
    );
  });

  it("posts the height of its content to the framing page, and again when it grows", async () => {
    const postMessage = vi.fn();
    vi.spyOn(window, "parent", "get").mockReturnValue({ postMessage } as unknown as Window);
    const rect = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect");
    rect.mockReturnValue({ height: 400.5 } as DOMRect);

    await render(<FrameHeight>content</FrameHeight>);
    expect(postMessage).toHaveBeenLastCalledWith({ type: "tunn-widget:height", height: 401 }, "*");

    rect.mockReturnValue({ height: 900 } as DOMRect);
    resize();
    expect(postMessage).toHaveBeenLastCalledWith({ type: "tunn-widget:height", height: 900 }, "*");
    vi.restoreAllMocks();
  });

  it("does nothing outside a frame", async () => {
    const postMessage = vi.spyOn(window, "postMessage");
    await render(<FrameHeight>content</FrameHeight>);
    expect(postMessage).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });
});

describe("CopyField", () => {
  const click = () => act(async () => container.querySelector("button")!.click());

  it("copies its value", async () => {
    const writeText = vi.fn(async () => {});
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    await render(<CopyField label="Link" hint="hint" value="https://portal.example/broneeri/acme" />);
    await click();
    expect(writeText).toHaveBeenCalledExactlyOnceWith("https://portal.example/broneeri/acme");
    expect(container.querySelector("button")!.textContent).toBe("Kopeeritud");
  });

  it("selects the text when the clipboard is refused", async () => {
    vi.stubGlobal("navigator", { clipboard: { writeText: () => Promise.reject(new Error("denied")) } });
    await render(<CopyField label="Link" hint="hint" value="abc" />);
    await click();
    const field = container.querySelector("textarea")!;
    expect([field.selectionStart, field.selectionEnd]).toEqual([0, 3]);
  });
});
