import { describe, expect, it } from "vitest";
import type { CardPurchase } from "../card-purchases";
import type { CreditCard } from "../credit-cards";
import type { Income } from "../incomes";
import type { Subscription } from "../subscriptions";
import { getUpcomingDays } from "../upcoming";

const sub = (fields: Partial<Subscription>) =>
  ({
    id: "s", name: "S", amount: 10, currency: "EUR", frequency: "monthly", dayOfMonth: 1, paymentMethod: "bank",
    creditCardId: null, startDate: "2026-01-01", endDate: null, ...fields,
  }) as Subscription;
const data = {
  subscriptions: [
    sub({ name: "Internet", amount: 60 }),
    sub({ name: "Rent", amount: 900 }),
    sub({ name: "Yesterday", dayOfMonth: 24 }),
    sub({ name: "Today", dayOfMonth: 25 }),
  ],
  incomes: [{ ...sub({ name: "Job", amount: 2000 }) } as unknown as Income],
  creditCards: [{ id: "visa", name: "Visa", statementDay: 23, dueDay: 29 }] as CreditCard[],
  purchases: [{ id: "p", creditCardId: "visa", purchaseDate: "2026-12-01", amount: 50 }] as CardPurchase[],
};

describe("getUpcomingDays", () => {
  it("starts today, continues into the next month and keeps card bills apart", () => {
    expect(getUpcomingDays(data, "2026-12-25", 3)).toEqual([
      { date: "2026-12-25", isCardBill: false, names: ["Today"], expenseTotal: 10, incomeTotal: 0 },
      { date: "2026-12-29", isCardBill: true, names: ["Visa"], expenseTotal: 50, incomeTotal: 0 },
      { date: "2027-01-01", isCardBill: false, names: ["Job", "Rent", "Internet"], expenseTotal: 960, incomeTotal: 2000 },
    ]);
  });
});
