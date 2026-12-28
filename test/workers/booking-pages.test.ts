/** Scenarios of the booking-link-and-widget spec. All companies here are fictional. */
import { env } from "cloudflare:workers";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as linkLayout from "@/app/broneeri/[slug]/layout";
import LinkPage from "@/app/broneeri/[slug]/page";
import SharePage from "@/app/minu/[slug]/jaga/page";
import * as widgetLayout from "@/app/vidin/[slug]/layout";
import WidgetPage from "@/app/vidin/[slug]/page";
import { BookingError } from "@/components/widget/BookingError";
import { BookingNotFound } from "@/components/widget/BookingNotFound";
import { StandaloneBooking } from "@/components/widget/StandaloneBooking";
import { SESSION_COOKIE } from "@/lib/account/session";
import { TERMS_VERSION } from "@/lib/account/terms";
import { createSession } from "@/lib/account/users";
import { accountUser, companyUser } from "@/lib/db/schema";
import { bookingSnippets } from "@/lib/widget/snippets";
import { company } from "@/lib/db/schema";
import { db, migrate, reset, row } from "./admin-helpers";

const mocks = vi.hoisted(() => ({
  open: false,
  cookies: new Map<string, string>(),
  channels: [] as string[],
}));

vi.mock("@/lib/booking/open", () => ({ isBookingOpen: async () => mocks.open }));
vi.mock("@/components/booking/BookingFlow", () => ({
  BookingFlow: ({ slug, channel }: { slug: string; channel: string }) => {
    mocks.channels.push(channel);
    return `booking form of ${slug}`;
  },
}));
vi.mock("next/cache", () => ({ cacheLife: () => {}, cacheTag: () => {} }));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ host: "localhost:3001" }),
  cookies: async () => ({
    get: (name: string) => (mocks.cookies.has(name) ? { name, value: mocks.cookies.get(name)! } : undefined),
  }),
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));

beforeAll(migrate);
beforeEach(async () => {
  await reset();
  await db.delete(accountUser);
  await db.insert(company).values([
    row("acme", {
      name: "Acme Tünnid",
      status: "claimed",
      website: "https://acme.example",
      facebook: "https://facebook.com/acme",
      phone: "5000 0001",
    }),
    row("rival", { name: "Konkurent", status: "claimed", website: "https://rival.example" }),
    row("bare", { name: "Ilma Kontaktita", status: "claimed" }),
    row("gone", { name: "Peidetud", status: "hidden" }),
    row("removed", { name: "Eemaldatud", status: "removed" }),
  ]);
  mocks.open = false;
  mocks.cookies.clear();
  mocks.channels.length = 0;
});

const render = async (slug: string, channel: "link" | "widget") =>
  renderToStaticMarkup(await StandaloneBooking({ slug, channel }));

const hrefs = (html: string) => [...html.matchAll(/href="([^"]*)"/g)].map((match) => match[1]);

describe.each(["link", "widget"] as const)("the %s page", (channel) => {
  it.each([
    ["on", true, "acme"],
    ["off", false, "acme"],
    ["off and without contacts", false, "bare"],
  ])("leads to no other company with booking %s", async (_state, open, slug) => {
    mocks.open = open;
    const html = await render(slug, channel);
    for (const href of hrefs(html)) {
      // Home, the two legal pages and this company's own way off the portal.
      expect(href).toMatch(new RegExp(`^(/|/tingimused|/privaatsus|/go/${slug}\\?.*|/api/photos/.*)$`));
    }
    expect(html).not.toMatch(/rival|Konkurent|<form|<input/);
  });

  it("shows the booking form with its own channel", async () => {
    mocks.open = true;
    const html = await render("acme", channel);
    expect(html).toContain("Acme Tünnid");
    expect(html).toContain("booking form of acme");
    expect(html).not.toContain("/go/acme");
    expect(mocks.channels).toEqual([channel]);
  });

  it("offers the company's own contacts when booking is off", async () => {
    const html = await render("acme", channel);
    expect(html).not.toContain("booking form");
    expect(html).toContain("/go/acme?to=website");
    expect(html).toContain("/go/acme?to=facebook");
    expect(html).toContain("<button");
  });

  it.each(["gone", "removed", "nobody"])("does not find %s", async (slug) => {
    mocks.open = true;
    await expect(render(slug, channel)).rejects.toThrow("NOT_FOUND");
  });
});

describe("links of the pages", () => {
  const targets = (html: string) => [...html.matchAll(/<a [^>]*>/g)].map((match) => match[0].includes("_blank"));

  it("open a new tab from the widget, which may not navigate its frame", async () => {
    const framed = targets(await render("acme", "widget"));
    expect(framed.length).toBeGreaterThan(3);
    expect(framed).not.toContain(false);
    expect(targets(await render("acme", "link"))).not.toContain(true);
  });

  it("are absent from the not-found and error states", () => {
    for (const element of [createElement(BookingNotFound), createElement(BookingError, { reset: () => {} })]) {
      expect(renderToStaticMarkup(element)).not.toContain("href");
    }
  });
});

describe("routes", () => {
  const props = (color?: string) => ({
    params: Promise.resolve({ slug: "acme" }),
    searchParams: Promise.resolve({ color }),
  });

  it("are kept out of search engines", () => {
    for (const layout of [linkLayout, widgetLayout]) {
      expect(layout.metadata.robots).toEqual({ index: false, follow: false });
    }
  });

  it("set the channel themselves", async () => {
    expect((await LinkPage(props())).props.channel).toBe("link");
    expect((await WidgetPage(props())).props.children.props.channel).toBe("widget");
  });

  it("apply only a colour of the form #rrggbb", async () => {
    const styled = async (color: string) => {
      const accent = (await WidgetPage(props(color))).props;
      // The page inside is async, which the static renderer can't take.
      return renderToStaticMarkup(createElement((await WidgetPage(props(color))).type, { color: accent.color }, "x"));
    };
    expect(await styled("#ffee00")).toContain("background:#ffee00;color:#000");
    expect(await styled("#003300")).toContain("background:#003300;color:#fff");
    for (const bad of ["red", "#fff", "#000000}body{display:none", "</style>"]) expect(await styled(bad)).toBe("x");
  });
});

describe("the sharing page", () => {
  const open = async (slug = "acme") => SharePage({ params: Promise.resolve({ slug }) });
  const show = async () => renderToStaticMarkup(await open()).replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"');

  async function logIn(termsAccepted = true) {
    await db.insert(accountUser).values({ id: "u1", email: "mari@example.com", createdAt: "2027-01-01" });
    await db.insert(companyUser).values({
      companyId: "acme",
      userId: "u1",
      termsVersion: termsAccepted ? TERMS_VERSION : null,
      termsAcceptedAt: termsAccepted ? "2027-01-01" : null,
      createdAt: "2027-01-01",
    });
    mocks.cookies.set(SESSION_COOKIE, await createSession(db, "u1", new Date()));
  }

  it("sends a visitor to log in", async () => {
    await expect(open()).rejects.toThrow("REDIRECT /sisene");
  });

  it("is not found for another company's user", async () => {
    await logIn();
    await expect(open("rival")).rejects.toThrow("NOT_FOUND");
  });

  it("asks for the terms first", async () => {
    await logIn(false);
    await expect(open()).rejects.toThrow("REDIRECT /minu/acme");
  });

  it("gives the link and both snippets, saying when they are not on yet", async () => {
    await logIn();
    const snippets = bookingSnippets(env.ENVIRONMENT === "production" ? "" : "http://localhost:3001", "acme");
    let html = await show();
    for (const snippet of Object.values(snippets)) expect(html).toContain(snippet);
    expect(html).toContain('role="status"');

    mocks.open = true;
    html = await show();
    expect(html).not.toContain('role="status"');
  });
});
