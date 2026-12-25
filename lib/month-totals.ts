import type { CardPurchase } from "@/lib/card-purchases";
import { getMonthlyAmount, getPaymentDays, isSubscriptionDueInMonth, toIsoDate } from "@/lib/frequency-utils";
import type { Income } from "@/lib/incomes";
import { getCategorySpending, type PurchaseCategory } from "@/lib/purchase-categories";
import type { Subscription } from "@/lib/subscriptions";

// Months are 0-based. `purchases` are those of the month, see getPurchasesOfMonth().

export interface DayTotals {
  expenseTotal: number;
  incomeTotal: number;
}

export function getPurchasesOfMonth(purchases: CardPurchase[], month: number, year: number): CardPurchase[] {
  const monthPrefix = toIsoDate(year, month, 1).slice(0, 8);
  return purchases.filter((purchase) => purchase.purchaseDate.startsWith(monthPrefix));
}

export function getExpenseTotal(
  subscriptions: Subscription[],
  purchases: CardPurchase[],
  month: number,
  year: number
): number {
  return (
    subscriptions.reduce((sum, sub) => sum + getMonthlyAmount(sub, month, year), 0) +
    purchases.reduce((sum, purchase) => sum + purchase.amount, 0)
  );
}

export function getIncomeTotal(incomes: Income[], month: number, year: number): number {
  return incomes.reduce((sum, income) => sum + getMonthlyAmount(income, month, year), 0);
}

/** For the spending chart: subscriptions with their total of the month, and the purchases of each shop. */
export function getExpenseEntries(
  subscriptions: Subscription[],
  purchases: CardPurchase[],
  month: number,
  year: number,
  categoryNames: Record<PurchaseCategory, string>
): Subscription[] {
  const date = toIsoDate(year, month, 1);
  const purchaseEntries = getCategorySpending(purchases).flatMap(({ category, merchants }) =>
    merchants.map((merchant): Subscription => ({
      id: `purchases-${category}-${merchant.name}`,
      userId: "",
      name: merchant.name,
      amount: merchant.total,
      currency: "EUR",
      frequency: "once",
      paymentMethod: "credit_card",
      creditCardId: null,
      dayOfMonth: 1,
      color: null,
      category: categoryNames[category],
      startDate: date,
      endDate: null,
      createdAt: date,
      updatedAt: date,
    }))
  );

  return [
    ...subscriptions
      .filter((sub) => isSubscriptionDueInMonth(sub, month, year))
      .map((sub) => ({ ...sub, amount: getMonthlyAmount(sub, month, year) })),
    ...purchaseEntries.filter((entry) => entry.amount > 0),
  ];
}

/** For the income chart: incomes with their total of the month. */
export function getIncomeEntries(incomes: Income[], month: number, year: number): Income[] {
  return incomes
    .map((income) => ({ ...income, amount: getMonthlyAmount(income, month, year) }))
    .filter((income) => income.amount > 0);
}

/** Totals by day of the month; days without payments are left out. */
export function getDayTotals(
  subscriptions: Subscription[],
  incomes: Income[],
  purchases: CardPurchase[],
  month: number,
  year: number
): Record<number, DayTotals> {
  const totals: Record<number, DayTotals> = {};
  const add = (day: number, key: keyof DayTotals, amount: number) => {
    totals[day] ??= { expenseTotal: 0, incomeTotal: 0 };
    totals[day][key] += amount;
  };

  subscriptions.forEach((sub) => getPaymentDays(sub, month, year).forEach((day) => add(day, "expenseTotal", sub.amount)));
  purchases.forEach((purchase) => add(Number(purchase.purchaseDate.slice(8)), "expenseTotal", purchase.amount));
  incomes.forEach((inc) => getPaymentDays(inc, month, year).forEach((day) => add(day, "incomeTotal", inc.amount)));
  return totals;
}
