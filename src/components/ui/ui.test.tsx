import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Illustration } from "@/components/illustration/Illustration";
import { BottomBar } from "./BottomBar";
import { Button, buttonClass } from "./Button";
import { Card } from "./Card";
import { CONTROL, Field } from "./Field";
import { Notice } from "./Notice";
import { OptionCard } from "./OptionCard";
import { PriceLines } from "./PriceLines";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function dom(node: React.ReactNode): HTMLElement {
  const host = document.createElement("div");
  host.innerHTML = renderToStaticMarkup(node);
  return host;
}

describe("Button", () => {
  it("does not submit a form unless told to", () => {
    expect(dom(<Button>Edasi</Button>).querySelector("button")!.type).toBe("button");
    expect(dom(<Button type="submit">Saada</Button>).querySelector("button")!.type).toBe("submit");
  });

  it.each(["primary", "secondary"] as const)("is tall enough to tap (%s)", (variant) => {
    expect(buttonClass(variant)).toContain("min-h-11");
  });
});

describe("Field", () => {
  it("ties the label, hint and error to the control", () => {
    const host = dom(
      <Field label="Telefon" hint="Firma helistab" error="Sisesta number">
        {(props) => <input name="phone" {...props} />}
      </Field>,
    );
    const input = host.querySelector("input")!;
    expect(input.closest("label")!.textContent).toBe("Telefon");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    const described = input.getAttribute("aria-describedby")!.split(" ");
    expect(described.map((id) => host.querySelector(`[id="${id}"]`)!.textContent)).toEqual(["Firma helistab", "Sisesta number"]);
  });

  it("marks nothing without a hint or an error", () => {
    const input = dom(<Field label="Nimi">{(props) => <input {...props} />}</Field>).querySelector("input")!;
    expect(input.className).toBe(CONTROL);
    expect(input.hasAttribute("aria-invalid")).toBe(false);
    expect(input.hasAttribute("aria-describedby")).toBe(false);
  });
});

describe("OptionCard", () => {
  it("is chosen by a click anywhere on it", async () => {
    const choose = vi.fn();
    const host = document.body.appendChild(document.createElement("div"));
    const root = createRoot(host);
    await act(async () =>
      root.render(<OptionCard name="way" value="pickup" title="Tulen ise järele" detail="Tartu" price="0 €" onChange={choose} />),
    );
    await act(async () => host.querySelector<HTMLElement>("label > span")!.click());
    expect(choose).toHaveBeenCalledOnce();
    expect(host.querySelector("input")!.checked).toBe(true);
    await act(async () => root.unmount());
    host.remove();
  });
});

describe("PriceLines", () => {
  it("lists the parts and the total", () => {
    const host = dom(
      <PriceLines
        caption="Hind"
        lines={[
          { label: "Tünn", total: 9800 },
          { label: "Transport", total: 2000 },
        ]}
        totalLabel="Kokku"
        total={11800}
      />,
    );
    const rows = [...host.querySelectorAll("tr")].map((row) => row.textContent!.replace(/\s/g, " "));
    expect(rows).toEqual(["Tünn98 €", "Transport20 €", "Kokku118 €"]);
  });
});

describe("BottomBar", () => {
  const bar = (framed: boolean) =>
    dom(
      <BottomBar title="118 €" detail="koos transpordiga" framed={framed}>
        <Button>Broneeri</Button>
      </BottomBar>,
    ).firstElementChild!;

  it("sticks to the bottom on a page and not in a frame", () => {
    expect(bar(false).className).toContain("sticky");
    expect(bar(true).className).not.toContain("sticky");
  });
});

describe("Card and Notice", () => {
  it("pass on a role and extra classes", () => {
    expect(dom(<Card className="mt-2">a</Card>).firstElementChild!.className).toContain("mt-2");
    expect(dom(<Notice tone="warn" role="status">a</Notice>).querySelector('[role="status"]')!.className).toContain("warn");
  });
});

describe("Illustration", () => {
  it.each(["wood", "electric", "sauna", "saunaAndTub"] as const)("draws %s and hides it from screen readers", (drawing) => {
    const svg = dom(<Illustration drawing={drawing} />).querySelector("svg")!;
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    expect(svg.querySelectorAll("path, rect, circle").length).toBeGreaterThan(5);
  });
});
