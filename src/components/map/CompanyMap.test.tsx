import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cardId } from "@/components/company/card-id";
import { CompanyMap } from "./CompanyMap";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("./Map", () => ({
  default: ({ onSelect, selectedId }: { onSelect: (id: string) => void; selectedId?: string }) => (
    <button data-selected={selectedId} onClick={() => onSelect("acme")} />
  ),
}));

let root: Root;
let container: HTMLElement;
let arrive: (near: boolean) => Promise<void>;

beforeEach(async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
        arrive = (isIntersecting) => act(async () => callback([{ isIntersecting }]));
      }
      observe() {}
      disconnect() {}
    },
  );
  container = document.body.appendChild(document.createElement("div"));
  root = createRoot(container);
  await act(async () => root.render(<CompanyMap className="h-60" tilesUrl="/t.pmtiles" />));
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
const map = () => container.querySelector("button");

describe("CompanyMap", () => {
  it("loads only when it is about to be seen", async () => {
    expect(map()).toBeNull();
    await arrive(false);
    expect(map()).toBeNull();
    await arrive(true);
    expect(map()).not.toBeNull();
  });

  it("opens the company's page from a marker", async () => {
    await arrive(true);
    await act(async () => map()!.click());
    expect(push).toHaveBeenCalledExactlyOnceWith("/rendifirma/acme");
  });

  it("goes to the company's card when it is on the page", async () => {
    // The same company on a page visited before, which Next.js keeps hidden in the document.
    const hidden = document.body.appendChild(document.createElement("article"));
    hidden.id = cardId("acme");
    hidden.checkVisibility = () => false;
    const card = document.body.appendChild(document.createElement("article"));
    card.id = cardId("acme");
    card.innerHTML = '<a href="/x">Acme</a>';
    card.scrollIntoView = vi.fn();
    card.checkVisibility = () => true;
    await arrive(true);
    await act(async () => map()!.click());
    expect(card.scrollIntoView).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(card.querySelector("a"));
    expect(map()!.dataset.selected).toBe("acme");
    expect(push).not.toHaveBeenCalled();
    card.remove();
    hidden.remove();
  });
});
