import { describe, expect, it } from "vitest";
import {
  countPaymentsUntil,
  getBillingDay,
  getEndOfMonthIso,
  getMonthlyAmount,
  getNextPaymentDate,
  getPaymentDatesBetween,
  getPaymentDays,
  hasDayInterval,
  isSubscriptionDueInMonth,
} from "../frequency-utils";

type Schedule = Parameters<typeof isSubscriptionDueInMonth>[0];
const sub = (overrides: Partial<Schedule> = {}): Schedule => ({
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

describe("getPaymentDays", () => {
  const weekly = sub({ frequency: "weekly", startDate: "2025-01-15", dayOfMonth: 3 });

  it("charges weekly subscriptions every seven days from the start date", () => {
    expect(getPaymentDays(weekly, 11, 2024)).toEqual([]);
    expect(getPaymentDays(weekly, 0, 2025)).toEqual([15, 22, 29]);
    expect(getPaymentDays(weekly, 1, 2025)).toEqual([5, 12, 19, 26]);
    // Across both daylight saving changes
    expect(getPaymentDays(weekly, 3, 2025)).toEqual([2, 9, 16, 23, 30]);
    expect(getPaymentDays(weekly, 10, 2025)).toEqual([5, 12, 19, 26]);
  });

  it("stops weekly payments at the end date, inclusively", () => {
    expect(getPaymentDays({ ...weekly, endDate: "2025-02-12" }, 1, 2025)).toEqual([5, 12]);
    expect(getPaymentDays({ ...weekly, endDate: "2025-02-11" }, 1, 2025)).toEqual([5]);
  });

  it("returns the single billing day for other frequencies", () => {
    expect(getPaymentDays(sub({ dayOfMonth: 31 }), 1, 2025)).toEqual([28]);
    expect(getPaymentDays(sub({ frequency: "quarterly" }), 1, 2025)).toEqual([]);
  });

  it("feeds monthly cost, payment count and next payment", () => {
    expect(getMonthlyAmount({ ...weekly, amount: 10 }, 3, 2025)).toBe(50);
    expect(countPaymentsUntil(weekly, "2025-02-05")).toBe(4);
    expect(getNextPaymentDate(weekly, "2025-02-06")).toBe("2025-02-12");
    expect(getNextPaymentDate({ ...weekly, endDate: "2025-02-11" }, "2025-02-06")).toBeNull();
  });
});

describe("incomes", () => {
  const months = (income: Parameters<typeof getMonthlyAmount>[0], year: number) =>
    Array.from({ length: 12 }, (_, month) => month + 1).filter((m) => getMonthlyAmount(income, m - 1, year) > 0);

  it("counts a half-yearly bonus twice a year, a yearly one once", () => {
    const bonus = { ...sub({ frequency: "biannually", startDate: "2026-05-01" }), amount: 3000 };
    expect(months(bonus, 2026)).toEqual([5, 11]);
    expect(months(bonus, 2027)).toEqual([5, 11]);
    expect(months({ ...bonus, frequency: "yearly" }, 2027)).toEqual([5]);
  });

  it("counts a one-time income once, even if its day is before the start date", () => {
    const once = { ...sub({ frequency: "once", startDate: "2026-03-20", endDate: "2026-03-20", dayOfMonth: 1 }), amount: 400 };
    expect(months(once, 2026)).toEqual([3]);
    expect(months(once, 2027)).toEqual([]);
  });
});

describe("getBillingDay", () => {
  it("moves days 29-31 to the last day of shorter months", () => {
    expect(getBillingDay(31, 1, 2025)).toBe(28);
    expect(getBillingDay(30, 1, 2024)).toBe(29);
    expect(getBillingDay(31, 3, 2025)).toBe(30);
    expect(getBillingDay(31, 0, 2025)).toBe(31);
  });
});

describe("countPaymentsUntil", () => {
  it.each<[Schedule["frequency"], string, number]>([
    ["monthly", "2025-03-09", 2],
    ["monthly", "2025-03-10", 3],
    ["quarterly", "2025-12-31", 4],
    ["biannually", "2025-07-10", 2],
    ["yearly", "2027-01-09", 2],
    ["once", "2030-01-01", 1],
  ])("counts the first payment (%s until %s)", (frequency, today, expected) => {
    expect(countPaymentsUntil(sub({ frequency }), today)).toBe(expected);
  });

  it("is 0 before the first payment and stops at the end date", () => {
    expect(countPaymentsUntil(sub({ startDate: "2026-01-01" }), "2025-06-01")).toBe(0);
    expect(countPaymentsUntil(sub({ endDate: "2025-04-30" }), "2030-01-01")).toBe(4);
  });
});

describe("getNextPaymentDate", () => {
  it("returns today or the next billing day", () => {
    expect(getNextPaymentDate(sub(), "2025-05-10")).toBe("2025-05-10");
    expect(getNextPaymentDate(sub(), "2025-12-11")).toBe("2026-01-10");
    expect(getNextPaymentDate(sub({ dayOfMonth: 31 }), "2025-02-01")).toBe("2025-02-28");
  });

  it("follows the interval from the start month", () => {
    expect(getNextPaymentDate(sub({ frequency: "yearly" }), "2025-01-11")).toBe("2026-01-10");
    expect(getNextPaymentDate(sub({ frequency: "quarterly", startDate: "2025-02-01" }), "2025-03-01")).toBe("2025-05-10");
    expect(getNextPaymentDate(sub({ startDate: "2028-06-01" }), "2025-03-01")).toBe("2028-06-10");
  });

  it("is null when nothing is left to pay", () => {
    expect(getNextPaymentDate(sub({ endDate: "2025-04-30" }), "2025-05-01")).toBeNull();
    expect(getNextPaymentDate(sub({ frequency: "once" }), "2025-02-01")).toBeNull();
  });
});

describe("getPaymentDatesBetween", () => {
  it("includes the first and the last day", () => {
    const entry = sub({ dayOfMonth: 10 });
    expect(getPaymentDatesBetween(entry, "2025-02-10", "2025-04-10")).toEqual(["2025-02-10", "2025-03-10", "2025-04-10"]);
    expect(getPaymentDatesBetween(entry, "2025-02-11", "2025-04-09")).toEqual(["2025-03-10"]);
  });
});

describe("hasDayInterval", () => {
  it("is only true for weekly payments", () => {
    expect(hasDayInterval("weekly")).toBe(true);
    expect(hasDayInterval("monthly")).toBe(false);
    expect(hasDayInterval("once")).toBe(false);
  });
});
