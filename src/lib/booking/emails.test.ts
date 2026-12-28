import { describe, expect, it } from "vitest";
import { companyEmail, customerEmail, type CompanyKind, type CustomerKind, type MailBooking } from "./emails";
import { BOOKING_CHANNELS } from "./types";

const KINDS: CustomerKind[] = [
  "verify",
  "requested",
  "confirmed",
  "declined",
  "expired",
  "cancelledByCompany",
  "cancelledByCustomer",
  "reminder",
];
const LINK = "https://tubdays.com/broneering/secret";
const SEARCH = "https://tubdays.com/otsi?kuupaev=2027-06-12";

const booking: MailBooking = {
  companyName: "Acme Tünnid",
  companyPhone: "+372 5000 0001",
  companyEmail: "info@acme.example",
  channel: "portal",
  productName: "Suur tünn",
  startDate: "2027-06-12",
  endDate: "2027-06-13",
  deliveryFrom: "10:00",
  deliveryTo: "12:00",
  pickupBy: "11:00",
  fulfilment: "delivery",
  address: "Riia 1, Tartu",
  total: 10000,
};

const extra = { link: LINK, searchLink: SEARCH, holdUntil: "02.06.2027 kell 12:00", reason: "Tünn läks katki" };
const urls = (text: string) => text.match(/https?:\/\/\S+/g) ?? [];

describe("customer emails", () => {
  it.each(BOOKING_CHANNELS.filter((channel) => channel !== "portal"))("of a %s booking offer only that company", (channel) => {
    for (const kind of KINDS) {
      const { subject, text } = customerEmail(kind, { ...booking, channel }, extra);
      expect(urls(`${subject} ${text}`), kind).toEqual([LINK]);
      expect(text, kind).not.toMatch(/teisi|otsi|portaal/i);
    }
  });

  it("offer the company's contacts after a declined widget request", () => {
    const { text } = customerEmail("declined", { ...booking, channel: "widget" }, { searchLink: SEARCH });
    expect(text).toContain("+372 5000 0001");
    expect(text).toContain("info@acme.example");
  });

  it("of a portal booking link to a search only when it ended without a rental", () => {
    const searching = KINDS.filter((kind) => customerEmail(kind, booking, extra).text.includes(SEARCH));
    expect(searching).toEqual(["declined", "expired", "cancelledByCompany"]);
  });

  it("show the dates, times and price", () => {
    const { text } = customerEmail("confirmed", booking, {});
    for (const part of ["12.06.2027 kell 10:00–12:00", "13.06.2027 kella 11:00-ks", "100\u00a0€", "Riia 1, Tartu"]) {
      expect(text).toContain(part);
    }
  });
});

describe("company emails", () => {
  const customer = { name: "Mari", email: "mari@example.com", phone: "+372 5555", notes: null };
  const dashboard = "https://tubdays.com/minu/acme/broneeringud";

  it("link only to the company's own dashboard, on every channel", () => {
    for (const channel of BOOKING_CHANNELS) {
      for (const kind of KINDS.filter((k) => k !== "verify") as CompanyKind[]) {
        const { text } = companyEmail(kind, { ...booking, channel }, { dashboard, customer });
        expect(urls(text), kind).toEqual([dashboard]);
      }
    }
  });

  it("say the customer was told only when there is an address", () => {
    const told = (email: string | null) =>
      companyEmail("cancelledByCompany", booking, { dashboard, customer: { ...customer, email } }).text;
    expect(told("mari@example.com")).toContain("Klient sai selle kohta e-kirja.");
    expect(told(null)).not.toContain("Klient sai selle kohta e-kirja.");
  });
});
