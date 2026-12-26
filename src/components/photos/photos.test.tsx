import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CompanyCard } from "@/components/company/CompanyCard";
import { fixtureCompany } from "@/lib/directory/fixtures";
import { MAX_BYTES } from "@/lib/photos/files";
import { PhotoGrid } from "./PhotoGrid";
import { PhotoLink } from "./PhotoLink";
import { PhotoList } from "./PhotoList";
import { PhotoUploader } from "./PhotoUploader";

const mocks = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mocks.refresh }) }));

const html = (node: React.ReactNode) => {
  const element = document.createElement("div");
  element.innerHTML = renderToStaticMarkup(node);
  return element;
};

describe("display", () => {
  it("shows the photos in order with alternative text, the first large", () => {
    const images = [...html(<PhotoGrid name="Acme" ids={["b", "a"]} />).querySelectorAll("img")];
    expect(images.map((img) => [img.getAttribute("src"), img.alt])).toEqual([
      ["/photos/b/page", "Acme: foto 1"],
      ["/photos/a/card", "Acme: foto 2"],
    ]);
  });

  it("leaves nothing behind without photos", () => {
    expect(renderToStaticMarkup(<PhotoGrid name="Acme" ids={[]} />)).toBe("");
    const card = html(<CompanyCard company={fixtureCompany("a")} price={{ kind: "ask", reason: "NO_PRICE" }} />);
    expect(card.querySelector("img")).toBeNull();
  });

  it("shows the first photo on a card", () => {
    const company = fixtureCompany("a", { photo: "/photos/b/card" });
    const image = html(<CompanyCard company={company} price={{ kind: "ask", reason: "NO_PRICE" }} />).querySelector("img");
    expect(image?.getAttribute("src")).toBe("/photos/b/card");
    expect(image?.alt).toBe("Testfirma a: foto");
  });

  it("links the dashboard to the photo page", () => {
    expect(html(<PhotoLink slug="acme" />).querySelector("a")?.getAttribute("href")).toBe("/minu/acme/fotod");
  });
});

describe("PhotoList", () => {
  const action = async () => ({});
  const steps = (element: Element) =>
    [...element.querySelectorAll("li")].map((li) =>
      [...li.querySelectorAll<HTMLButtonElement>('button[name="step"]')].map((button) => button.value),
    );

  it("offers only the moves that are possible, and deletion after a second tap", () => {
    const list = html(<PhotoList ids={["a", "b", "c"]} hidden={null} move={action} remove={action} />);
    expect(steps(list)).toEqual([["1"], ["-1", "1"], ["-1"]]);
    expect(list.querySelectorAll("details button")).toHaveLength(3);
  });

  it("only deletes for the admin", () => {
    const list = html(<PhotoList ids={["a", "b"]} hidden={null} remove={action} />);
    expect(steps(list)).toEqual([[], []]);
    expect(list.querySelectorAll("details button")).toHaveLength(2);
  });
});

/** Stands in for the browser's request, so the test decides when it progresses and ends. */
class FakeRequest {
  static sent: FakeRequest[] = [];
  upload: { onprogress?: (event: Partial<ProgressEvent>) => void } = {};
  onload?: () => void;
  onerror?: () => void;
  status = 0;
  responseText = "";
  url = "";
  body!: FormData;
  open(_method: string, url: string) {
    this.url = url;
  }
  send(body: FormData) {
    this.body = body;
    FakeRequest.sent.push(this);
  }
  answer(status: number, body: object) {
    this.status = status;
    this.responseText = JSON.stringify(body);
    this.onload!();
  }
}

describe("PhotoUploader", () => {
  let root: Root;
  let container: HTMLDivElement;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal("XMLHttpRequest", FakeRequest);
    FakeRequest.sent = [];
    mocks.refresh.mockClear();
    container = document.body.appendChild(document.createElement("div"));
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  const render = (free = 8) => act(() => root.render(<PhotoUploader url="/minu/acme/fotod/upload" free={free} />));
  const photo = (name: string, size = 10) => new File([new Uint8Array(size)], name, { type: "image/jpeg" });

  async function submit(files: File[], rights = true) {
    const input = container.querySelector<HTMLInputElement>('input[type="file"]')!;
    Object.defineProperty(input, "files", { value: files, configurable: true });
    container.querySelector<HTMLInputElement>('input[name="rights"]')!.checked = rights;
    await act(async () => container.querySelector("form")!.requestSubmit());
  }
  const alert = () => container.querySelector('[role="alert"]')?.textContent;

  it.each([
    ["no file", [], true, 8, "Vali vähemalt üks foto."],
    ["no confirmation", ["a.jpg"], false, 8, "Märgi kinnitus"],
    ["more files than places", ["a.jpg", "b.jpg"], true, 1, "Fotosid võib olla kuni 8."],
  ])("sends nothing with %s", async (_name, names, rights, free, expected) => {
    render(free as number);
    await submit((names as string[]).map((name) => photo(name)), rights as boolean);
    expect(alert()).toContain(expected);
    expect(FakeRequest.sent).toEqual([]);
  });

  it("uploads one at a time, shows progress and refreshes the page", async () => {
    render();
    await submit([photo("a.jpg"), photo("b.jpg")]);
    expect(FakeRequest.sent).toHaveLength(1);
    expect(FakeRequest.sent[0].url).toBe("/minu/acme/fotod/upload");
    expect(FakeRequest.sent[0].body.get("rights")).toBe("on");
    expect(container.querySelector("button")!.disabled).toBe(true);

    act(() => FakeRequest.sent[0].upload.onprogress!({ lengthComputable: true, loaded: 1, total: 4 }));
    expect(container.querySelector("progress")!.value).toBe(25);
    expect(container.textContent).toContain("Laadin üles fotot 1/2: 25%");

    await act(async () => FakeRequest.sent[0].answer(201, { id: "x" }));
    expect(FakeRequest.sent).toHaveLength(2);
    await act(async () => FakeRequest.sent[1].answer(201, { id: "y" }));
    expect(container.textContent).toContain("Fotod on lisatud.");
    expect(container.querySelector("progress")).toBeNull();
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });

  it("stops at a refused file and says which and why", async () => {
    render();
    await submit([photo("a.jpg"), photo("b.heic"), photo("c.jpg")]);
    await act(async () => FakeRequest.sent[0].answer(201, { id: "x" }));
    await act(async () => FakeRequest.sent[1].answer(400, { error: "type" }));
    expect(alert()).toContain("b.heic: See fail pole");
    expect(FakeRequest.sent).toHaveLength(2);
    // The first one did arrive.
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });

  it("does not send a file over the limit", async () => {
    render();
    await submit([photo("big.jpg", MAX_BYTES + 1)]);
    expect(alert()).toContain("big.jpg: Fail on suurem kui 10 MB.");
    expect(FakeRequest.sent).toEqual([]);
  });

  it("offers no form when every place is taken", () => {
    render(0);
    expect(container.querySelector("input")).toBeNull();
    expect(container.textContent).toContain("Lisatud on 8 fotot.");
  });
});
