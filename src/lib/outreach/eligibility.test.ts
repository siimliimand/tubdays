import { describe, expect, it } from "vitest";
import { localDate } from "@/lib/pricing";
import { needsTypeConfirmation, refusalFor, type Target } from "./eligibility";

const today = localDate("2027-05-31");
const eligible: Target = {
  status: "unclaimed",
  type: "OU",
  email: "info@firma.example",
  doNotContact: null,
  lastContactAt: null,
};

describe("refusalFor", () => {
  it("allows an unclaimed company with an email that nobody has contacted", () => {
    expect(refusalFor(eligible, today)).toBeNull();
  });

  it.each([
    [{ status: "claimed" }, "notUnclaimed"],
    [{ status: "hidden" }, "notUnclaimed"],
    [{ status: "removed" }, "notUnclaimed"],
    [{ email: null }, "noEmail"],
    [{ email: "" }, "noEmail"],
    [{ doNotContact: true }, "doNotContact"],
    [{ type: "FIE" }, "soleTrader"],
    [{ lastContactAt: "2027-05-31" }, "recent"],
    [{ lastContactAt: "2027-05-02" }, "recent"],
  ] as const)("refuses %j as %s", (change, reason) => {
    expect(refusalFor({ ...eligible, ...change }, today)).toBe(reason);
  });

  it("allows writing again 30 days after the last contact", () => {
    expect(refusalFor({ ...eligible, lastContactAt: "2027-05-01" }, today)).toBeNull();
  });

  it("asks for confirmation only for an unknown type", () => {
    expect(needsTypeConfirmation("unknown")).toBe(true);
    for (const type of ["OU", "AS", "MTU"] as const) expect(needsTypeConfirmation(type)).toBe(false);
  });
});
