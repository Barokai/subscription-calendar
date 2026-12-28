import { describe, expect, it } from "vitest";
import { de } from "../../locales/de";
import { en } from "../../locales/en";
import { findEntryProblem } from "../entry-checks";
import { FREQUENCIES, RECURRING_FREQUENCIES } from "../frequencies";
import { getPaymentDatesBetween } from "../frequency-utils";
import { getAnnualCost } from "../insights";

describe("frequencies", () => {
  it.each(["daily", "biweekly", "fortnightly", "", "toString"])("refuses %j, which nobody can choose", (frequency) => {
    expect(findEntryProblem({ frequency })).toBe("invalidFrequency");
  });

  it("offers everything except single payments as an interval", () => {
    expect([...RECURRING_FREQUENCIES, "once"].sort()).toEqual([...FREQUENCIES].sort());
  });

  it.each([["en", en], ["de", de]])("has a different name for each in %s", (_, t) => {
    const labels = Object.values(t.frequencies);
    expect(new Set(labels).size).toBe(FREQUENCIES.length);
    expect(labels.every(Boolean)).toBe(true);
  });

  it.each(RECURRING_FREQUENCIES)("costs per year what a year of %s payments adds up to", (frequency) => {
    const entry = { amount: 1, frequency, startDate: "2025-01-01", endDate: null, dayOfMonth: 1 };
    expect(getPaymentDatesBetween(entry, "2026-01-01", "2026-12-31")).toHaveLength(getAnnualCost(entry));
  });
});
