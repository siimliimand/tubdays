import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ContactActions, type ContactFlags } from ".";

const ALL: ContactFlags = { website: true, phone: true, email: true, facebook: true, instagram: true };
const NONE: ContactFlags = { website: false, phone: false, email: false, facebook: false, instagram: false };

let root: Root;
let container: HTMLElement;
const fetchMock = vi.fn<typeof fetch>();

async function render(contacts: ContactFlags = ALL, slug = "acme") {
  await act(async () =>
    root.render(<ContactActions slug={slug} from="/rendifirma/acme?utm_source=x" contacts={contacts} />),
  );
}

const button = () => container.querySelector("button");
const links = () => [...container.querySelectorAll("a")];
const click = () => act(async () => button()!.click());
const phoneResponse = () => Response.json({ phone: "+372 5000 0001" });

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});
beforeEach(() => {
  container = document.body.appendChild(document.createElement("div"));
  root = createRoot(container);
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

describe("ContactActions", () => {
  it("links to the tracked redirect with the cleaned page", async () => {
    await render();
    expect(links().map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["Koduleht", "/go/acme?to=website&from=%2Frendifirma%2Facme"],
      ["Facebook", "/go/acme?to=facebook&from=%2Frendifirma%2Facme"],
      ["Instagram", "/go/acme?to=instagram&from=%2Frendifirma%2Facme"],
      ["Saada e-kiri", "/go/acme?to=email&from=%2Frendifirma%2Facme"],
    ]);
    expect(links().every((a) => a.rel === "nofollow")).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows only what the company has", async () => {
    await render({ ...NONE, website: true });
    expect(links()).toHaveLength(1);
    expect(button()).toBeNull();

    await render(NONE);
    expect(container.innerHTML).toBe("");
  });

  it("reveals the number as a tel: link after one POST", async () => {
    let respond!: (response: Response) => void;
    fetchMock.mockReturnValue(new Promise((resolve) => (respond = resolve)));
    await render({ ...NONE, phone: true });
    expect(button()!.textContent).toBe("Näita telefoninumbrit");

    await click();
    expect(button()!.disabled).toBe(true);
    expect(button()!.textContent).toBe("Laen numbrit…");
    await click();
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith("/api/companies/acme/phone", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: '{"from":"/rendifirma/acme"}',
    });

    await act(async () => respond(phoneResponse()));
    const [link] = links();
    expect(link.getAttribute("href")).toBe("tel:+37250000001");
    expect(link.textContent).toBe("+372 5000 0001");
    expect(document.activeElement).toBe(link);
    expect(button()).toBeNull();
  });

  it.each([
    ["the network fails", () => Promise.reject(new TypeError("offline"))],
    ["the company is gone", () => Promise.resolve(Response.json({ error: "not_found" }, { status: 404 }))],
    ["the answer is not JSON", () => Promise.resolve(new Response("oops", { status: 500 }))],
  ])("offers another try when %s", async (_case, answer) => {
    fetchMock.mockImplementationOnce(answer);
    await render({ ...NONE, phone: true });
    await click();
    expect(container.querySelector('[role="alert"]')!.textContent).toContain("Proovi uuesti");
    expect(button()!.disabled).toBe(false);

    fetchMock.mockResolvedValueOnce(phoneResponse());
    await click();
    expect(links()[0].textContent).toBe("+372 5000 0001");
    expect(container.querySelector('[role="alert"]')).toBeNull();
  });

  it("forgets the number when the company changes", async () => {
    fetchMock.mockResolvedValueOnce(phoneResponse());
    await render({ ...NONE, phone: true });
    await click();
    await render({ ...NONE, phone: true }, "other");
    expect(container.textContent).toBe("Näita telefoninumbrit");
  });
});
