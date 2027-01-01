import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { Calculator } from "@/components/estimate/Calculator";
import { MainAction, RentalScope } from "./Rental";

let search = "";
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(search) }));

const line = { label: "Päev", total: 1 };
const fetchMock = vi.fn(async () =>
  Response.json({
    ok: true,
    days: 2,
    products: [
      { type: "sauna", name: "Saun", from: 5000, total: 9000, lines: [line] },
      { type: "wood_tub", name: "Tünn", from: 8000, total: 15800, lines: [line] },
    ],
  }),
);

let root: Root;
let container: HTMLElement;

async function render(query: string, props: { booking: boolean; calculator?: boolean }) {
  search = query;
  vi.stubGlobal("fetch", fetchMock);
  container = document.body.appendChild(document.createElement("div"));
  root = createRoot(container);
  await act(async () =>
    root.render(
      <RentalScope>
        {props.calculator !== false && <Calculator slug="acme" today="2027-01-01" selfPickup extras={[]} />}
        <div id="bar">
          <MainAction slug="acme" price="alates 80 €" booking={props.booking} place="bar" />
        </div>
      </RentalScope>,
    ),
  );
}
const bar = () => container.querySelector("#bar")!;
const link = () => bar().querySelector("a")!;

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
  fetchMock.mockClear();
});

describe("the main action of a company page", () => {
  it("shows the total of what was searched for and books its days", async () => {
    await render("lat=58.38&lng=26.72&tyyp=wood_tub&kuupaev=2027-01-23&kuni=2027-01-24", { booking: true });
    expect(bar().textContent).toContain("158\u00a0€hinnang koos tarnega");
    expect(link().textContent).toBe("Broneeri 23.–24. jaan");
    expect(link().getAttribute("href")).toBe("/rendifirma/acme/broneeri?kuupaev=2027-01-23&kuni=2027-01-24");
  });

  it("takes the cheapest total when no kind was asked for", async () => {
    await render("kuupaev=2027-01-23", { booking: true });
    expect(bar().textContent).toContain("90\u00a0€hinnang ilma tarneta");
    expect(link().getAttribute("href")).toBe("/rendifirma/acme/broneeri?kuupaev=2027-01-23");
  });

  it("drops the total as soon as a date changes", async () => {
    await render("kuupaev=2027-01-23", { booking: true });
    const input = container.querySelector<HTMLInputElement>('input[type="date"]')!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "2027-01-30");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(bar().textContent).toContain("alates 80 €");
    expect(bar().textContent).not.toContain("hinnang");
    expect(link().textContent).toBe("Broneeri 30. jaan");
  });

  it("offers booking without dates", async () => {
    await render("", { booking: true });
    expect(link().textContent).toBe("Broneeri");
    expect(link().getAttribute("href")).toBe("/rendifirma/acme/broneeri");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("offers contact and no total when the company takes no bookings", async () => {
    await render("kuupaev=2027-01-23", { booking: false, calculator: false });
    expect(bar().textContent).toBe("alates 80 €Võta ühendust");
    expect(link().getAttribute("href")).toBe("#contact");
  });
});
