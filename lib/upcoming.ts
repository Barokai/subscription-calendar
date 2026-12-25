import { getCardBills } from "@/lib/card-bills";
import type { CardPurchase } from "@/lib/card-purchases";
import type { CreditCard } from "@/lib/credit-cards";
import { getPaymentDays, toIsoDate } from "@/lib/frequency-utils";
import type { Income } from "@/lib/incomes";
import type { Subscription } from "@/lib/subscriptions";

/** What happens on one day. A card bill gets its own entry, because its payments already count on their own days. */
export interface UpcomingDay {
  date: string; // YYYY-MM-DD
  isCardBill: boolean;
  /** Names of the entries, or of the card */
  names: string[];
  expenseTotal: number;
  incomeTotal: number;
}

/** The next days with payments, income or card bills, from today on within this and the next month. In euros. */
export function getUpcomingDays(
  data: { subscriptions: Subscription[]; incomes: Income[]; creditCards: CreditCard[]; purchases: CardPurchase[] },
  todayIso: string,
  limit: number
): UpcomingDay[] {
  const [startYear, startMonth] = todayIso.split("-").map(Number);
  const days: UpcomingDay[] = [];

  for (let index = startYear * 12 + startMonth - 1; index <= startYear * 12 + startMonth; index++) {
    const year = Math.floor(index / 12);
    const month = index % 12;
    const byDate = new Map<string, UpcomingDay>();
    const add = (day: number, name: string, key: "expenseTotal" | "incomeTotal", amount: number) => {
      const date = toIsoDate(year, month, day);
      const entry = byDate.get(date) ?? { date, isCardBill: false, names: [], expenseTotal: 0, incomeTotal: 0 };
      entry.names.push(name);
      entry[key] += amount;
      byDate.set(date, entry);
    };
    // Largest first, because long lists of names are cut off
    const largestFirst = (a: { amount: number }, b: { amount: number }) => b.amount - a.amount;
    [...data.incomes].sort(largestFirst).forEach((income) =>
      getPaymentDays(income, month, year).forEach((day) => add(day, income.name, "incomeTotal", income.amount))
    );
    [...data.subscriptions].sort(largestFirst).forEach((sub) =>
      getPaymentDays(sub, month, year).forEach((day) => add(day, sub.name, "expenseTotal", sub.amount))
    );
    days.push(
      ...byDate.values(),
      ...getCardBills(data.subscriptions, data.purchases, data.creditCards, month, year).map((bill) => ({
        date: bill.debitDate,
        isCardBill: true,
        names: [bill.card.name],
        expenseTotal: bill.total,
        incomeTotal: 0,
      }))
    );
  }

  return days
    .filter((day) => day.date >= todayIso)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, limit);
}
