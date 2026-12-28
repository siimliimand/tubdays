// @vitest-environment jsdom
/** `public/widget/v1.js`, run as another website would run it. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

const source = readFileSync(join(process.cwd(), "public/widget/v1.js"), "utf8");
const PORTAL = "https://portal.example";

/** Runs the script from a tag between two paragraphs of a page. */
function run(attributes: Record<string, string> = {}, parent: HTMLElement = document.body) {
  document.body.innerHTML = "<p>before</p><p>after</p>";
  const script = document.createElement("script");
  // Not executed by jsdom; the code below runs with it as `currentScript`.
  script.src = `${PORTAL}/widget/v1.js`;
  for (const [name, value] of Object.entries({ "data-company": "acme", ...attributes })) {
    script.setAttribute(name, value);
  }
  if (parent === document.body) parent.insertBefore(script, parent.lastElementChild);
  else parent.appendChild(script);
  Object.defineProperty(document, "currentScript", { configurable: true, get: () => script });
  new Function(source)();
  return script;
}

const frame = () => document.querySelector("iframe")!;

function post(data: unknown, origin = PORTAL, from: MessageEventSource | null = frame().contentWindow) {
  window.dispatchEvent(new MessageEvent("message", { data, origin, source: from }));
}
const height = (value: unknown) => ({ type: "tunn-widget:height", height: value });

afterEach(() => {
  document.head.innerHTML = "";
  document.body.innerHTML = "";
});

describe("widget script", () => {
  it("is under 5 KB and uses no cookies or storage", () => {
    expect(Buffer.byteLength(source)).toBeLessThan(5 * 1024);
    expect(source).not.toMatch(/document\.cookie|localStorage|sessionStorage|indexedDB/);
  });

  it("puts the frame next to its tag, from the origin of the script", () => {
    const script = run();
    expect(script.nextElementSibling).toBe(frame());
    expect(frame().src).toBe(`${PORTAL}/vidin/acme`);
    expect(frame().title).toBe("Broneerimine");
  });

  it("does nothing without a company", () => {
    run({ "data-company": "" });
    expect(document.querySelector("iframe, button")).toBeNull();
  });

  it("goes into the body when the tag is in the head", () => {
    run({}, document.head);
    expect(frame().parentElement).toBe(document.body);
  });

  it("follows the height of its own frame", () => {
    run();
    post(height(1234.2));
    expect(frame().style.height).toBe("1235px");
    post(height(500));
    expect(frame().style.height).toBe("500px");
  });

  it("ignores messages from another origin or another window", () => {
    run();
    post(height(1000), "https://evil.example");
    post(height(1000), PORTAL, window);
    expect(frame().style.height).toBe("600px");
  });

  it("ignores messages that are not a sensible height", () => {
    run();
    for (const data of [null, "900", { height: 900 }, height("900"), height(0), height(-1), height(1e9)]) post(data);
    expect(frame().style.height).toBe("600px");
  });

  it("passes on a colour of the form #rrggbb", () => {
    run({ "data-color": "#0a7F5c" });
    expect(new URL(frame().src).searchParams.get("color")).toBe("#0a7F5c");
  });

  it.each(["red", "#fff", "0a7f5c", "#0a7f5cff", "#0a7f5c;}body{display:none"])("drops the colour %s", (color) => {
    run({ "data-color": color });
    expect(frame().src).toBe(`${PORTAL}/vidin/acme`);
  });

  it("opens the booking from a button, loading nothing before the click", () => {
    // jsdom has no modal dialogs.
    const showModal = vi.fn();
    HTMLDialogElement.prototype.showModal = showModal;
    run({ "data-button": "Broneeri tünn", "data-color": "#ffee00" });
    const button = document.querySelector("button")!;
    expect(button.textContent).toBe("Broneeri tünn");
    expect(button.style.color).toBe("rgb(0, 0, 0)");
    expect(document.querySelector("iframe")).toBeNull();

    button.click();
    button.click();
    expect(showModal).toHaveBeenCalledTimes(2);
    expect(document.querySelectorAll("iframe")).toHaveLength(1);
    post(height(900));
    expect(frame().style.height).toBe("900px");
  });
});
