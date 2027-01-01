import { act } from "react";
import { createRoot } from "react-dom/client";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { TurnstileWidget } from "./TurnstileWidget";

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});

describe("TurnstileWidget", () => {
  it("renders into its own element and removes itself again", async () => {
    const render = vi.fn(() => "widget-1");
    const remove = vi.fn();
    window.turnstile = { render, remove };
    const root = createRoot(document.createElement("div"));

    await act(async () => root.render(<TurnstileWidget siteKey="key" />));
    expect(render).toHaveBeenCalledExactlyOnceWith(expect.any(HTMLDivElement), {
      sitekey: "key",
      size: "flexible",
      theme: "light",
    });

    await act(async () => root.unmount());
    expect(remove).toHaveBeenCalledExactlyOnceWith("widget-1");
    delete window.turnstile;
  });
});
