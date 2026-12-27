import type { CardPurchase } from "@/lib/card-purchases";
import { getMonthlyAmount } from "@/lib/frequency-utils";
import type { Income } from "@/lib/incomes";
import { getExpenseTotal, getIncomeTotal, getPurchasesOfMonth } from "@/lib/month-totals";
import { getPurchaseCategory, type PurchaseCategory } from "@/lib/purchase-categories";
import type { Subscription } from "@/lib/subscriptions";

/** The 50/30/20 rule: shares of the income for needs, wants and savings. */
export const BUDGET_GROUPS = ["needs", "wants", "savings"] as const;

export type BudgetGroup = (typeof BUDGET_GROUPS)[number];

export const BUDGET_TARGETS: Record<BudgetGroup, number> = { needs: 50, wants: 30, savings: 20 };

/** Groups chosen by the user, by the key of the item */
export type BudgetChoices = Partial<Record<string, BudgetGroup>>;

export interface BudgetItem {
  key: string;
  label: string;
  amount: number;
  group: BudgetGroup;
}

const SAVINGS = /spar(en|plan|buch|konto)|saving|invest|\betf\b|vorsorge|pension|rücklage|bauspar/i;
const NEEDS =
  /haus|miete|rent|wohn|strom|energie|heizung|wasser|versicherung|insurance|auto|mobil|transport|handy|phone|internet|gemeinde|bank|finanz|finance|kredit|kinder|child|gewerkschaft|versorgung|utilit|bildung|education|gesundheit(?! &)/i;

const NEEDED_PURCHASES: PurchaseCategory[] = ["groceries", "home", "health", "transport", "fees", "kids"];

export function guessBudgetGroup(label: string): BudgetGroup {
  if (SAVINGS.test(label)) {
    return "savings";
  }
  return NEEDS.test(label) ? "needs" : "wants";
}

/**
 * Expenses of a month (0-based), put together by category; entries without one stay single.
 * Amounts must be in euros, `purchases` those of the month.
 */
export function getBudgetItems(
  subscriptions: Subscription[],
  purchases: CardPurchase[],
  month: number,
  year: number,
  purchaseNames: Record<PurchaseCategory, string>,
  choices: BudgetChoices = {}
): BudgetItem[] {
  const items = new Map<string, BudgetItem>();
  const add = (key: string, label: string, amount: number, guess: BudgetGroup) => {
    const item = items.get(key) ?? { key, label, amount: 0, group: choices[key] ?? guess };
    items.set(key, { ...item, amount: item.amount + amount });
  };

  subscriptions.forEach((sub) => {
    const amount = getMonthlyAmount(sub, month, year);
    if (amount === 0) {
      return;
    }
    const category = sub.category?.trim();
    const label = category || sub.name.trim();
    add(`${category ? "category" : "name"}:${label.toLowerCase()}`, label, amount, guessBudgetGroup(label));
  });
  purchases.forEach((purchase) => {
    const category = getPurchaseCategory(purchase);
    const guess = NEEDED_PURCHASES.includes(category) ? "needs" : "wants";
    add(`purchase:${category}`, purchaseNames[category], purchase.amount, guess);
  });

  return [...items.values()].sort((a, b) => b.amount - a.amount);
}

export interface BudgetShare {
  group: BudgetGroup;
  amount: number;
  /** Percent of the income */
  share: number;
}

/** What is not spent on needs or wants counts as savings; it is negative if they exceed the income. */
export function getBudget(items: BudgetItem[], income: number): BudgetShare[] {
  const spent = (group: BudgetGroup) =>
    items.filter((item) => item.group === group).reduce((sum, item) => sum + item.amount, 0);
  const needs = spent("needs");
  const wants = spent("wants");
  const amounts: Record<BudgetGroup, number> = { needs, wants, savings: income - needs - wants };
  return BUDGET_GROUPS.map((group) => ({
    group,
    amount: amounts[group],
    share: income > 0 ? (amounts[group] / income) * 100 : 0,
  }));
}

export interface YearOverview {
  /** January to December */
  months: { income: number; expenses: number }[];
  income: number;
  expenses: number;
  items: BudgetItem[];
}

/** A calendar year, month by month. Amounts must be in euros. */
export function getYearOverview(
  subscriptions: Subscription[],
  incomes: Income[],
  purchases: CardPurchase[],
  year: number,
  purchaseNames: Record<PurchaseCategory, string>,
  choices: BudgetChoices = {}
): YearOverview {
  const items = new Map<string, BudgetItem>();
  const months = Array.from({ length: 12 }, (_, month) => {
    const monthPurchases = getPurchasesOfMonth(purchases, month, year);
    getBudgetItems(subscriptions, monthPurchases, month, year, purchaseNames, choices).forEach((item) => {
      items.set(item.key, { ...item, amount: item.amount + (items.get(item.key)?.amount ?? 0) });
    });
    return {
      income: getIncomeTotal(incomes, month, year),
      expenses: getExpenseTotal(subscriptions, monthPurchases, month, year),
    };
  });

  return {
    months,
    income: months.reduce((sum, month) => sum + month.income, 0),
    expenses: months.reduce((sum, month) => sum + month.expenses, 0),
    items: [...items.values()].sort((a, b) => b.amount - a.amount),
  };
}
