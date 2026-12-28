import { describe, expect, it } from "vitest";
import {
  getActiveSubscriptions,
  getAnnualCost,
  getCategoryCosts,
  getMonthlyReserve,
  getPercentChange,
  getPriceIncreases,
  getUpcomingBills,
} from "../insights";
import type { Subscription } from "../subscriptions";

const TODAY = "2026-12-25";
const sub = (fields: Partial<Subscription>) =>
  ({
    id: "s", userId: "u", name: "S", amount: 10, currency: "EUR", frequency: "monthly", dayOfMonth: 5,
    category: null, startDate: "2026-01-05", endDate: null, ...fields,
  }) as Subscription;

describe("insights", () => {
  it("has no percentage for a change from nothing", () => {
    expect(getPercentChange(0, 0)).toBe(0);
    expect(getPercentChange(0, 20)).toBeNull();
    expect(getPercentChange(20, 0)).toBe(-100);
    expect(getPercentChange(20, 25)).toBe(25);
  });

  it("knows what an entry costs in a year", () => {
    expect((["once", "yearly", "quarterly", "monthly", "weekly"] as const).map((frequency) => getAnnualCost({ amount: 1, frequency })))
      .toEqual([0, 1, 4, 12, 52]);
  });

  it("keeps entries that end today or start later", () => {
    const entries = [
      sub({ id: "today", endDate: TODAY }),
      sub({ id: "ended", endDate: "2026-12-24" }),
      sub({ id: "later", startDate: "2027-04-01" }),
      sub({ id: "once", frequency: "once", endDate: "2027-01-05" }),
    ];
    expect(getActiveSubscriptions(entries, TODAY).map((s) => s.id)).toEqual(["today", "later"]);
  });

  it("lists rare payments that are due soon", () => {
    const bills = getUpcomingBills(
      [
        sub({ id: "yearly", frequency: "yearly", startDate: "2026-02-10", dayOfMonth: 10 }),
        sub({ id: "quarterly", frequency: "quarterly", startDate: "2026-01-12", dayOfMonth: 12 }),
        sub({ id: "summer", frequency: "yearly", startDate: "2026-07-01" }),
        sub({ id: "monthly" }),
        sub({ id: "ended", frequency: "yearly", startDate: "2026-01-20", endDate: "2026-12-31" }),
      ],
      TODAY,
      "2027-02-28"
    );
    expect(bills.map((b) => [b.subscription.id, b.date])).toEqual([["quarterly", "2027-01-12"], ["yearly", "2027-02-10"]]);
  });

  it("spreads rare payments over the year", () => {
    const entries = [sub({ frequency: "yearly", amount: 120 }), sub({ frequency: "quarterly", amount: 30 }), sub({ amount: 999 })];
    expect(getMonthlyReserve(entries, TODAY)).toBe(20);
  });

  it("finds price increases since a day", () => {
    const entries = [
      sub({ id: "old", name: "Netflix", amount: 15, endDate: "2026-05-31" }),
      sub({ id: "new", name: "Netflix", amount: 20, startDate: "2026-06-01" }),
      sub({ id: "old2", name: "Phone", amount: 15, endDate: "2026-05-31" }),
      sub({ id: "cheaper", name: "Phone", amount: 10, startDate: "2026-06-01" }),
      sub({ id: "long ago", name: "Rent", amount: 900, startDate: "2024-01-01", endDate: "2024-12-31" }),
      sub({ id: "rent", name: "Rent", amount: 950, startDate: "2025-01-01" }),
    ];
    const increases = getPriceIncreases(entries, TODAY, "2025-12-25");
    expect(increases.map((i) => [i.subscription.id, i.previousAmount, i.extraPerYear])).toEqual([["new", 15, 60]]);
  });

  it("groups by category, most expensive first", () => {
    const costs = getCategoryCosts([
      sub({ id: "a", category: "Home", amount: 1 }),
      sub({ id: "b", category: "Car", amount: 50 }),
      sub({ id: "c", category: "Home", amount: 2 }),
      sub({ id: "d" }),
    ]);
    expect(costs.map((c) => [c.category, c.annualTotal, c.subscriptions.map((s) => s.id).join()])).toEqual([
      ["Car", 600, "b"],
      ["", 120, "d"],
      ["Home", 36, "c,a"],
    ]);
  });
});
