import { describe, expect, it } from "vitest";
import { getEndOfMonthIso, isSubscriptionDueInMonth } from "../frequency-utils";

const sub = (overrides: Partial<Parameters<typeof isSubscriptionDueInMonth>[0]> = {}) => ({
  frequency: "monthly",
  startDate: "2025-01-01",
  endDate: null,
  dayOfMonth: 10,
  ...overrides,
});

describe("isSubscriptionDueInMonth", () => {
  it("charges open-ended subscriptions from the start month on", () => {
    expect(isSubscriptionDueInMonth(sub(), 11, 2024)).toBe(false);
    expect(isSubscriptionDueInMonth(sub(), 0, 2025)).toBe(true);
    expect(isSubscriptionDueInMonth(sub(), 11, 2030)).toBe(true);
  });

  it("stops after the end date", () => {
    const ended = sub({ endDate: "2025-05-31" });
    expect(isSubscriptionDueInMonth(ended, 4, 2025)).toBe(true);
    expect(isSubscriptionDueInMonth(ended, 5, 2025)).toBe(false);
  });

  it("compares the billing day with the end date, inclusively", () => {
    expect(isSubscriptionDueInMonth(sub({ endDate: "2025-05-09" }), 4, 2025)).toBe(false);
    expect(isSubscriptionDueInMonth(sub({ endDate: "2025-05-10" }), 4, 2025)).toBe(true);
  });

  it("uses the last day of short months for billing days 29-31", () => {
    const ended = sub({ dayOfMonth: 31, endDate: "2025-02-28" });
    expect(isSubscriptionDueInMonth(ended, 1, 2025)).toBe(true);
    expect(isSubscriptionDueInMonth(ended, 2, 2025)).toBe(false);
  });

  it.each([5, 14, 15, 20])("charges one version in a mid-month price change (day %i)", (dayOfMonth) => {
    const versions = [
      sub({ dayOfMonth, endDate: "2025-06-14" }),
      sub({ dayOfMonth, startDate: "2025-06-15" }),
    ];
    for (const month of [4, 5, 6]) {
      expect(versions.filter((v) => isSubscriptionDueInMonth(v, month, 2025))).toHaveLength(1);
    }
  });

  it("keeps one-time entries whose billing day is after the stored end date", () => {
    const once = sub({ frequency: "once", startDate: "2025-03-05", endDate: "2025-03-05", dayOfMonth: 20 });
    expect(isSubscriptionDueInMonth(once, 2, 2025)).toBe(true);
    expect(isSubscriptionDueInMonth(once, 3, 2025)).toBe(false);
  });

  it("keeps the first payment of longer intervals and respects their end", () => {
    const yearly = sub({ frequency: "yearly", startDate: "2025-03-15", endDate: "2026-12-31", dayOfMonth: 1 });
    expect(isSubscriptionDueInMonth(yearly, 2, 2025)).toBe(true);
    expect(isSubscriptionDueInMonth(yearly, 2, 2026)).toBe(true);
    expect(isSubscriptionDueInMonth(yearly, 2, 2027)).toBe(false);
  });
});

describe("getEndOfMonthIso", () => {
  it("returns the last day of the month", () => {
    expect(getEndOfMonthIso("2025-12-01")).toBe("2025-12-31");
    expect(getEndOfMonthIso("2024-02-01")).toBe("2024-02-29");
  });
});
