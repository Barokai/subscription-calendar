import { describe, expect, it } from "vitest";
import type { CardPurchase } from "../card-purchases";
import type { CreditCard } from "../credit-cards";
import type { Income } from "../incomes";
import {
  getDayTotals,
  getExpenseEntries,
  getExpenseTotal,
  getIncomeEntries,
  getIncomeTotal,
  getPurchasesOfMonth,
} from "../month-totals";
import type { Subscription } from "../subscriptions";

const sub = (fields: Partial<Subscription>) =>
  ({ id: "s", amount: 10, frequency: "monthly", dayOfMonth: 5, startDate: "2026-01-01", endDate: null, ...fields }) as Subscription;
const income = (fields: Partial<Income>) =>
  ({ id: "i", amount: 1000, frequency: "monthly", dayOfMonth: 5, startDate: "2026-01-01", endDate: null, ...fields }) as Income;
const purchase = (purchaseDate: string, amount: number, creditCardId = "visa") =>
  ({ id: purchaseDate, purchaseDate, amount, creditCardId }) as CardPurchase;
const cards = [{ id: "visa", name: "Visa" }, { id: "master", name: "Master" }] as CreditCard[];

const JUNE = 5;
const subscriptions = [sub({}), sub({ id: "yearly", frequency: "yearly", startDate: "2026-01-05", amount: 99 })];
const purchases = getPurchasesOfMonth(
  [purchase("2026-05-31", 1), purchase("2026-06-05", 20), purchase("2026-06-30", 5), purchase("2025-06-05", 7)],
  JUNE,
  2026
);

describe("month totals", () => {
  it("takes the purchases of the month only", () => {
    expect(purchases.map((p) => p.amount)).toEqual([20, 5]);
  });

  it("adds what is due in the month", () => {
    expect(getExpenseTotal(subscriptions, purchases, JUNE, 2026)).toBe(35);
    expect(getExpenseTotal(subscriptions, [], 0, 2026)).toBe(109);
    expect(getIncomeTotal([income({}), income({ frequency: "yearly" })], JUNE, 2026)).toBe(1000);
  });

  it("lists entries for the charts that add up to the totals", () => {
    const entries = getExpenseEntries(subscriptions, purchases, cards, JUNE, 2026, "Purchases");
    expect(entries.map((e) => [e.id, e.amount, e.category])).toEqual([
      ["s", 10, undefined],
      ["purchases-visa", 25, "Purchases"],
    ]);
    expect(getIncomeEntries([income({}), income({ frequency: "yearly" })], JUNE, 2026)).toHaveLength(1);
  });

  it("adds up each day", () => {
    expect(getDayTotals(subscriptions, [income({})], purchases, JUNE, 2026)).toEqual({
      5: { expenseTotal: 30, incomeTotal: 1000 },
      30: { expenseTotal: 5, incomeTotal: 0 },
    });
  });
});
