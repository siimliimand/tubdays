import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { sendInquiry } from "@/lib/inquiry/actions";
import type { InquiryState } from "@/lib/inquiry/types";
import { localDate } from "@/lib/pricing";
import { InquiryFields } from "./InquiryFields";

vi.mock("@/lib/inquiry/actions", () => ({ sendInquiry: vi.fn() }));
const action = vi.mocked(sendInquiry);

let root: Root;
let container: HTMLElement;
/** Counts how often the robot check is created anew. */
const mounted = vi.fn();

function Check() {
  return <div ref={(element) => void (element && mounted())} />;
}

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});
beforeEach(async () => {
  action.mockReset();
  mounted.mockReset();
  container = document.body.appendChild(document.createElement("div"));
  root = createRoot(container);
  await act(async () =>
    root.render(
      <InquiryFields
        slug="acme"
        today={localDate("2027-06-01")}
        hasPhone
        productTypes={["wood_tub"]}
        turnstile={<Check />}
      />,
    ),
  );
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

const input = (name: string) => container.querySelector<HTMLInputElement>(`[name=${name}]`)!;
const button = () => container.querySelector("button")!;
const alert = () => container.querySelector("[role=alert]")?.textContent;
const submit = () => act(async () => button().click());
const answer = (state: InquiryState) => action.mockResolvedValue(state);

describe("InquiryFields", () => {
  it("sends the fields under their names", async () => {
    answer({ result: "sent" });
    input("place").value = "Tartu";
    input("consent").click();
    await submit();

    const data = action.mock.calls[0][1];
    expect([...data.keys()]).toEqual([
      "slug",
      "dateFrom",
      "dateTo",
      "place",
      "productType",
      "people",
      "message",
      "name",
      "email",
      "phone",
      "consent",
    ]);
    expect(data.get("slug")).toBe("acme");
    expect(data.get("place")).toBe("Tartu");
    expect(data.get("consent")).toBe("on");
  });

  it("starts the date fields at today", () => {
    expect(input("dateFrom").min).toBe("2027-06-01");
    expect(input("dateTo").min).toBe("2027-06-01");
    expect(container.textContent).toContain("Puuküttega tünn");
  });

  it("shows each error at its field, keeps what was typed and renews the robot check", async () => {
    answer({ errors: { email: "Vale aadress.", consent: "Vaja nõusolekut." } });
    input("name").value = "Mari";
    input("email").value = "mari";
    await submit();

    expect(input("name").value).toBe("Mari");
    expect(input("email").value).toBe("mari");
    expect(input("email").getAttribute("aria-invalid")).toBe("true");
    expect(document.getElementById(input("email").getAttribute("aria-describedby")!)!.textContent).toBe("Vale aadress.");
    expect(input("name").hasAttribute("aria-invalid")).toBe(false);
    expect(container.textContent).toContain("Vaja nõusolekut.");
    expect(alert()).toBe("Päringut ei saadetud. Paranda märgitud väljad.");
    expect(document.activeElement).toBe(input("email"));
    expect(mounted).toHaveBeenCalledTimes(2);
  });

  it("disables the button while sending", async () => {
    let finish!: (state: InquiryState) => void;
    action.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    await submit();

    expect(button().disabled).toBe(true);
    expect(button().textContent).toBe("Saadan…");
    await act(async () => finish({ error: "Proovi hiljem." }));
    expect(button().disabled).toBe(false);
    expect(alert()).toBe("Proovi hiljem.");
  });

  it("keeps the form when the server cannot be reached", async () => {
    action.mockRejectedValue(new TypeError("offline"));
    input("name").value = "Mari";
    await submit();

    expect(input("name").value).toBe("Mari");
    expect(alert()).toBe("Midagi läks valesti. Proovi uuesti.");
  });

  it.each([
    ["sent", "status", "Päring on saadetud."],
    ["suppressed", "status", "testkeskkonnas kirju ei saadeta"],
    ["failed", "alert", "Palun helistage ettevõttele"],
  ] as const)("replaces the form when the inquiry is %s", async (result, role, text) => {
    answer({ result });
    await submit();

    expect(container.querySelector("form")).toBeNull();
    const message = container.querySelector(`[role=${role}]`)!;
    expect(message.textContent).toContain(text);
    expect(document.activeElement).toBe(message);
  });
});
