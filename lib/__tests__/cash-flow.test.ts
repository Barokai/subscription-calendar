import { describe, expect, it } from "vitest";
import type { CardPurchase } from "@/lib/card-purchases";
import type { CreditCard } from "@/lib/credit-cards";
import type { Income } from "@/lib/incomes";
import type { Subscription } from "@/lib/subscriptions";
import { getCardSpending, getCashFlow } from "../cash-flow";

const NOW = "2026-01-01T00:00:00Z";
const VISA: CreditCard = {
  id: "visa", userId: "u", name: "Visa", statementDay: 23, dueDay: 29, createdAt: NOW, updatedAt: NOW,
};

function sub(overrides: Partial<Subscription>): Subscription {
  return {
    id: "s", userId: "u", name: "S", amount: 100, currency: "EUR", frequency: "monthly",
    paymentMethod: "bank", creditCardId: null, dayOfMonth: 10, color: null, category: null,
    startDate: "2026-01-01", endDate: null, createdAt: NOW, updatedAt: NOW, ...overrides,
  };
}

function income(dayOfMonth: number, amount: number): Income {
  return {
    id: "i", userId: "u", name: "Job", amount, currency: "EUR", frequency: "monthly", dayOfMonth,
    startDate: "2026-01-01", endDate: null, createdAt: NOW, updatedAt: NOW,
  };
}

function purchase(purchaseDate: string, amount: number, creditCardId = "visa"): CardPurchase {
  return {
    id: `${purchaseDate}|${amount}`, userId: "u", creditCardId, purchaseDate, description: "Shop", amount,
    currency: "EUR", category: null, createdAt: NOW, updatedAt: NOW,
  };
}

const base = {
  subscriptions: [], incomes: [], creditCards: [], purchases: [], spendingPerMonth: {}, startBalance: 0,
  todayIso: "2026-12-25",
};

describe("getCashFlow", () => {
  it("counts only what is still to come in the current month", () => {
    const rows = getCashFlow({
      ...base,
      subscriptions: [sub({ dayOfMonth: 10 }), sub({ id: "b", dayOfMonth: 25, amount: 7 }), sub({ id: "c", dayOfMonth: 28, amount: 20 })],
      incomes: [income(14, 1000), income(27, 500)],
      startBalance: 300,
    });
    expect(rows).toHaveLength(12);
    expect(rows[0]).toMatchObject({ isoMonth: "2026-12", incomeTotal: 500, expenseTotal: 20, runningBalance: 780 });
    expect(rows[1]).toMatchObject({ isoMonth: "2027-01", incomeTotal: 1500, expenseTotal: 127, runningBalance: 2153 });
  });

  it("leaves out a card bill that is already debited", () => {
    const data = { ...base, creditCards: [VISA], purchases: [purchase("2026-12-01", 50)], months: 1 };
    expect(getCashFlow({ ...data, todayIso: "2026-12-28" })[0].expenseTotal).toBe(50);
    expect(getCashFlow({ ...data, todayIso: "2026-12-29" })[0].expenseTotal).toBe(0);
  });

  it("estimates card purchases for the days that are not known yet", () => {
    const rows = getCashFlow({
      ...base,
      creditCards: [VISA],
      purchases: [purchase("2026-12-20", 50)],
      spendingPerMonth: { visa: 365 }, // 12 a day
      months: 3,
    });
    expect(rows[0].expenseTotal).toBeCloseTo(50 + 3 * 12); // 21 to 23 December
    expect(rows[0].estimatedTotal).toBeCloseTo(3 * 12);
    expect(rows[1].estimatedTotal).toBeCloseTo(31 * 12); // 24 December to 23 January
    expect(rows[2].estimatedTotal).toBeCloseTo(31 * 12);
  });

  it("adds up to twelve times the monthly amount in a year", () => {
    const rows = getCashFlow({ ...base, creditCards: [VISA], spendingPerMonth: { visa: 1000 } });
    expect(rows.at(-1)?.runningBalance).toBeCloseTo(-12000, -2);
  });

  it("estimates nothing without an expected amount", () => {
    expect(getCashFlow({ ...base, creditCards: [VISA] })[3].expenseTotal).toBe(0);
  });
});

describe("getCardSpending", () => {
  it("returns null for a card without purchases", () => {
    expect(getCardSpending([purchase("2026-12-01", 5, "other")], "visa")).toBeNull();
  });

  it("averages over the time covered by purchases", () => {
    const spending = getCardSpending([purchase("2026-01-01", 100), purchase("2026-03-01", 100)], "visa");
    expect(spending?.average).toBeCloseTo((200 / 60) * (365 / 12));
  });

  it("does not extrapolate from a few days", () => {
    const spending = getCardSpending([purchase("2026-01-01", 28)], "visa");
    expect(spending).toEqual({ average: 365 / 12, typical: null });
  });

  it("ignores purchases older than a year", () => {
    const spending = getCardSpending([purchase("2024-01-01", 99999), purchase("2026-01-01", 28)], "visa");
    expect(spending?.average).toBeCloseTo(365 / 12);
  });

  it("finds the typical month, whatever a holiday cost", () => {
    const spending = getCardSpending(
      [["2025-11-20", 5], ["2025-12-05", 100], ["2026-01-05", 5000], ["2026-02-05", 120], ["2026-03-05", 1]].map(
        ([date, amount]) => purchase(date as string, amount as number)
      ),
      "visa"
    );
    expect(spending?.typical).toBe(120);
  });

  it("is never negative", () => {
    expect(getCardSpending([purchase("2026-01-01", -28)], "visa")?.average).toBe(0);
  });
});
