import { describe, expect, it } from "vitest";
import { getBudget, getBudgetItems, getYearOverview, guessBudgetGroup } from "@/lib/budget";
import type { CardPurchase } from "@/lib/card-purchases";
import type { Income } from "@/lib/incomes";
import type { PurchaseCategory } from "@/lib/purchase-categories";
import type { Subscription } from "@/lib/subscriptions";

const names = { groceries: "Groceries", restaurants: "Eating out" } as Record<PurchaseCategory, string>;

const sub = (name: string, category: string | null, amount: number): Subscription => ({
  id: name,
  userId: "u",
  name,
  amount,
  currency: "EUR",
  frequency: "monthly",
  paymentMethod: "bank",
  creditCardId: null,
  dayOfMonth: 1,
  color: null,
  category,
  startDate: "2026-01-01",
  endDate: null,
  createdAt: "",
  updatedAt: "",
});

const purchase = (description: string, amount: number) =>
  ({ description, amount, category: null, purchaseDate: "2026-12-03" }) as CardPurchase;

describe("guessBudgetGroup", () => {
  it.each(["Haus", "Versicherungen", "Auto", "Handy", "Gemeinde", "Bank", "Kinder", "Utilities", "Finanzen"])(
    "counts %s as a need",
    (label) => expect(guessBudgetGroup(label)).toBe("needs")
  );

  it.each(["Sparen", "Bausparvertrag", "ETF", "Savings"])("counts %s as savings", (label) =>
    expect(guessBudgetGroup(label)).toBe("savings")
  );

  it.each(["Accounts", "Vereine", "Spenden", "Entertainment", "Gesundheit & Fitness", "Netflix"])(
    "counts %s as a want",
    (label) => expect(guessBudgetGroup(label)).toBe("wants")
  );
});

describe("getBudgetItems", () => {
  it("puts categories and purchases together and keeps entries without one single", () => {
    const items = getBudgetItems(
      [sub("Rent", "Haus", 800), sub("Power", "haus", 100), sub("Netflix", null, 10)],
      [purchase("Billa", 50), purchase("Restaurant", 40)],
      11,
      2026,
      names
    );
    expect(items.map(({ label, amount, group }) => [label, amount, group])).toEqual([
      ["Haus", 900, "needs"],
      ["Groceries", 50, "needs"],
      ["Eating out", 40, "wants"],
      ["Netflix", 10, "wants"],
    ]);
  });

  it("uses the chosen group and leaves out what is not due", () => {
    const items = getBudgetItems(
      [sub("Club", "Vereine", 20), { ...sub("Old", "Haus", 5), endDate: "2026-02-01" }],
      [],
      11,
      2026,
      names,
      { "category:vereine": "needs" }
    );
    expect(items).toEqual([{ key: "category:vereine", label: "Vereine", amount: 20, group: "needs" }]);
  });
});

describe("getBudget", () => {
  const items = getBudgetItems(
    [sub("Rent", "Haus", 1000), sub("Netflix", null, 500), sub("ETF", "Sparen", 200)],
    [],
    11,
    2026,
    names
  );

  it("counts what is left and the saved entries as savings", () => {
    expect(getBudget(items, 2000)).toEqual([
      { group: "needs", amount: 1000, share: 50 },
      { group: "wants", amount: 500, share: 25 },
      { group: "savings", amount: 500, share: 25 },
    ]);
  });

  it("has negative savings if needs and wants exceed the income", () => {
    expect(getBudget(items, 1200)[2].amount).toBe(-300);
  });

  it("has no shares without income", () => {
    expect(getBudget(items, 0).map((part) => part.share)).toEqual([0, 0, 0]);
  });
});

describe("getYearOverview", () => {
  const salary = { amount: 1000, frequency: "monthly", dayOfMonth: 1, startDate: "2026-03-01", endDate: null } as Income;

  it("adds up the twelve months of the calendar year", () => {
    const year = getYearOverview(
      [sub("Rent", "Haus", 500), { ...sub("Old", "Haus", 100), endDate: "2026-02-28" }],
      [salary],
      [purchase("Billa", 50), { ...purchase("Billa", 70), purchaseDate: "2025-12-03" }],
      2026,
      names
    );
    expect(year.months[0]).toEqual({ income: 0, expenses: 600 });
    expect(year.months[11]).toEqual({ income: 1000, expenses: 550 });
    expect(year.income).toBe(10000);
    expect(year.expenses).toBe(6250);
    expect(year.items.map(({ label, amount }) => [label, amount])).toEqual([
      ["Haus", 6200],
      ["Groceries", 50],
    ]);
  });
});
