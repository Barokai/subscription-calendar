import { describe, expect, it } from "vitest";
import type { CardPurchase } from "@/lib/card-purchases";
import type { CreditCard } from "@/lib/credit-cards";
import type { Subscription } from "@/lib/subscriptions";
import { getBankDebitTotal, getCardBills, getCardColor, getDebitDate } from "../card-bills";
import { getMonthlyAmount } from "../frequency-utils";

const NOW = "2026-01-01T00:00:00Z";

function card(id: string, statementDay: number, dueDay: number, createdAt = NOW): CreditCard {
  return { id, userId: "u", name: id, statementDay, dueDay, createdAt, updatedAt: createdAt };
}

function sub(overrides: Partial<Subscription>): Subscription {
  return {
    id: "s", userId: "u", name: "S", amount: 10, currency: "EUR", frequency: "monthly",
    paymentMethod: "credit_card", creditCardId: "visa", dayOfMonth: 10, color: null, category: null,
    startDate: "2026-01-01", endDate: null, createdAt: NOW, updatedAt: NOW, ...overrides,
  };
}

function purchase(purchaseDate: string, amount: number, creditCardId: string | null = "visa"): CardPurchase {
  return {
    id: `${purchaseDate}|${amount}`, userId: "u", creditCardId, purchaseDate, description: "Shop", amount,
    currency: "EUR", category: null, createdAt: NOW, updatedAt: NOW,
  };
}

describe("getDebitDate", () => {
  it.each([
    // statement at the end of the month, debited on the 5th
    ["2026-01-10", 31, 5, "2026-02-05"],
    ["2026-01-31", 31, 5, "2026-02-05"],
    ["2026-02-28", 31, 5, "2026-03-05"],
    ["2026-12-20", 31, 5, "2027-01-05"],
    // statement in the middle of the month, debited on the 20th
    ["2026-01-15", 15, 20, "2026-01-20"],
    ["2026-01-16", 15, 20, "2026-02-20"],
    ["2026-12-16", 15, 20, "2027-01-20"],
    // debited on the statement day itself
    ["2026-01-31", 31, 31, "2026-01-31"],
    ["2026-02-10", 31, 31, "2026-02-28"],
  ])("payment on %s, statement %i, due %i: debited on %s", (payment, statementDay, dueDay, expected) => {
    expect(getDebitDate(payment, { statementDay, dueDay })).toBe(expected);
  });
});

describe("getCardBills", () => {
  const visa = card("visa", 31, 5);
  const master = card("master", 15, 20);

  it("collects the payments of the statement period", () => {
    const subscriptions = [
      sub({ name: "early", dayOfMonth: 3 }),
      sub({ name: "late", dayOfMonth: 31, amount: 5 }),
      sub({ name: "bank", paymentMethod: "bank", creditCardId: null }),
      sub({ name: "m", creditCardId: "master", dayOfMonth: 16, amount: 7 }),
    ];
    const bills = getCardBills(subscriptions, [], [visa, master], 2, 2026);
    expect(bills.map((b) => [b.card.id, b.debitDate, b.total, b.items.map((i) => `${i.name} ${i.date}`)])).toEqual([
      ["visa", "2026-03-05", 15, ["early 2026-02-03", "late 2026-02-28"]],
      ["master", "2026-03-20", 7, ["m 2026-02-16"]],
    ]);
  });

  it("lists every payment of a weekly subscription", () => {
    const [bill] = getCardBills([sub({ frequency: "weekly", startDate: "2026-01-02" })], [], [visa], 1, 2026);
    expect(bill.items.map((i) => i.date)).toEqual(["2026-01-02", "2026-01-09", "2026-01-16", "2026-01-23", "2026-01-30"]);
    expect(bill.total).toBe(50);
  });

  it("adds single purchases and deducts refunds", () => {
    const purchases = [
      purchase("2026-01-31", 99),
      purchase("2026-02-01", 20),
      purchase("2026-02-28", -5),
      purchase("2026-03-01", 99),
      purchase("2026-02-10", 99, "other"),
    ];
    const [bill] = getCardBills([sub({ dayOfMonth: 3 })], purchases, [visa], 2, 2026);
    expect(bill.items.map((i) => [i.date, i.name, i.amount])).toEqual([
      ["2026-02-01", "Shop", 20],
      ["2026-02-03", "S", 10],
      ["2026-02-28", "Shop", -5],
    ]);
    expect(bill.total).toBe(25);
    expect(getBankDebitTotal([sub({ dayOfMonth: 3 })], purchases, [visa], 2, 2026)).toBe(25);
  });

  it("has no bill without payments", () => {
    expect(getCardBills([sub({})], [], [visa, master], 0, 2026)).toEqual([]);
  });

  it("puts every payment into exactly one bill, on its debit date, for all day combinations", () => {
    // One payment on every day
    const daily = [1, 2, 3, 4, 5, 6, 7].map((day) =>
      sub({ id: `day-${day}`, frequency: "weekly", startDate: `2027-01-0${day}`, endDate: "2028-12-31" })
    );
    const days = [1, 2, 14, 15, 27, 28, 29, 30, 31];
    for (const statementDay of days) {
      for (const dueDay of days) {
        const c = card("visa", statementDay, dueDay);
        const items = Array.from({ length: 28 }, (_, i) => getCardBills(daily, [], [c], i % 12, 2027 + Math.floor(i / 12)))
          .flat()
          .flatMap((bill) => bill.items.map((item) => ({ date: item.date, debitDate: bill.debitDate })));
        expect(new Set(items.map((i) => i.date)).size).toBe(731);
        expect(items).toHaveLength(731);
        expect(items.filter((i) => getDebitDate(i.date, c) !== i.debitDate || i.debitDate < i.date)).toEqual([]);
      }
    }
  });
});

describe("getBankDebitTotal", () => {
  const visa = card("visa", 31, 5);

  it("counts bank payments when they are made and card payments when they are billed", () => {
    const subscriptions = [
      sub({ frequency: "yearly", startDate: "2026-03-01", amount: 100 }),
      sub({ paymentMethod: "bank", creditCardId: null, amount: 1 }),
    ];
    expect([1, 2, 3, 4].map((month) => getBankDebitTotal(subscriptions, [], [visa], month, 2026))).toEqual([1, 1, 101, 1]);
    expect(getMonthlyAmount(subscriptions[0], 2, 2026)).toBe(100);
  });

  it("counts single bank payments on their day, only in their month", () => {
    const paid = [purchase("2026-03-05", 4, null), purchase("2026-03-20", 6, null), purchase("2026-04-01", 9, null)];
    expect(getBankDebitTotal([], paid, [visa], 2, 2026)).toBe(10);
    expect(getBankDebitTotal([], paid, [visa], 2, 2026, "2026-03-05")).toBe(6);
    expect(getCardBills([], paid, [visa], 2, 2026)).toEqual([]);
  });

  it("does not lose payments whose card is unknown", () => {
    expect(getBankDebitTotal([sub({ creditCardId: "deleted" })], [], [visa], 2, 2026)).toBe(10);
  });
});

describe("getCardColor", () => {
  it("keeps the color of existing cards when one is added", () => {
    const first = card("z", 1, 1, "2026-01-01T00:00:00Z");
    const second = card("a", 1, 1, "2026-02-01T00:00:00Z");
    expect(getCardColor(first, [second, first])).toBe(getCardColor(first, [first]));
    expect(getCardColor(second, [second, first])).not.toBe(getCardColor(first, [second, first]));
  });
});
