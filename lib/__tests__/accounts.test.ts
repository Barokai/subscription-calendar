import { describe, expect, it } from "vitest";
import type { Subscription } from "@/lib/subscriptions";
import {
  getAccountMonths,
  getAccountTotals,
  getBalancesToday,
  getPaidIn,
  getRunningEntries,
  guessAccountKind,
  isValidAccount,
  parseStoredAccounts,
  suggestEntryNames,
  type Account,
} from "../accounts";
import { getNetBetween } from "../cash-flow";

const NOW = "2026-01-01T00:00:00Z";

function sub(overrides: Partial<Subscription>): Subscription {
  return {
    id: "s", userId: "u", name: "Savings plan", amount: 100, currency: "EUR", frequency: "monthly",
    paymentMethod: "bank", creditCardId: null, dayOfMonth: 10, color: null, category: "Savings",
    startDate: "2026-01-01", endDate: null, createdAt: NOW, updatedAt: NOW, ...overrides,
  };
}

function account(overrides: Partial<Account>): Account {
  return {
    id: "a", name: "Plan", kind: "savings", amount: 1000, updatedOn: "2026-12-01", available: false, yearlyRate: 0,
    entryNames: ["savings plan"], ...overrides,
  };
}

const bank = (overrides: Partial<Account> = {}) =>
  account({ id: "bank", kind: "bank", available: true, entryNames: [], ...overrides });

describe("guessAccountKind", () => {
  it("tells crypto, stocks and savings apart, and leaves out insurance", () => {
    const kinds = [
      ["Krypto (Karte)", "Sparen"], ["NASDAQ100", "Sparen"], ["Bausparer", "Sparen"], ["World ETF", null],
      ["Gesundheitsvorsorge Beispiel", "Versicherungen"], ["Netflix", "Entertainment"],
    ].map(([name, category]) => guessAccountKind({ name: name!, category }));
    expect(kinds).toEqual(["crypto", "stocks", "savings", "stocks", null, null]);
  });
});

describe("suggestEntryNames", () => {
  it("suggests running entries that are not paid into another account", () => {
    const entries = getRunningEntries(
      [
        sub({ id: "1", name: "Crypto 1" }),
        sub({ id: "2", name: "Crypto 2" }),
        sub({ id: "3", name: "Crypto old", endDate: "2026-05-31" }),
        // Price change: one entry per name
        sub({ id: "4", name: "Crypto 1", startDate: "2025-01-01", endDate: "2027-12-31" }),
      ],
      "2026-12-27"
    );
    expect(entries.map((entry) => entry.id)).toEqual(["1", "2"]);
    expect(suggestEntryNames("crypto", entries, [account({ entryNames: ["crypto 2"] })])).toEqual(["crypto 1"]);
    expect(suggestEntryNames("stocks", entries, [])).toEqual([]);
  });
});

describe("getPaidIn", () => {
  it("counts payments after the first day, also across a price change", () => {
    const versions = [sub({ endDate: "2026-11-30" }), sub({ id: "new", name: " savings Plan", amount: 150, startDate: "2026-12-01" })];
    expect(getPaidIn(account({}), versions, "2026-10-10", "2026-12-10")).toBe(250);
    expect(getPaidIn(account({}), versions, "2026-12-10", "2026-12-10")).toBe(0);
  });
});

describe("getBalancesToday", () => {
  const net = (afterIso: string) => (afterIso === "2026-12-01" ? -300 : 0);

  it("adds what the calendar knows since the amount was entered", () => {
    const accounts = [bank(), bank({ id: "second" }), account({}), account({ id: "cash", kind: "cash" })];
    expect(getBalancesToday(accounts, [sub({})], "2026-12-27", net)).toEqual({ bank: 700, second: 1000, a: 1100, cash: 1000 });
  });

  it("adds interest for the days in between", () => {
    const balances = getBalancesToday([account({ yearlyRate: 3.65, entryNames: [] })], [], "2026-12-11", net);
    expect(balances.a).toBeCloseTo(1001);
  });
});

describe("getAccountMonths", () => {
  const cashFlow = [{ isoMonth: "2026-12", runningBalance: 500 }, { isoMonth: "2027-01", runningBalance: 400 }];

  it("moves savings from the bank to their account", () => {
    const accounts = [bank(), account({ id: "cash", kind: "cash", amount: 50, available: true }), account({})];
    const balances = { bank: 600, cash: 50, a: 1000 };
    expect(getAccountTotals(accounts, balances)).toEqual({ available: 650, total: 1650 });
    expect(getAccountMonths(accounts, balances, [sub({ dayOfMonth: 31 })], cashFlow, "2026-12-27")).toEqual([
      { isoMonth: "2026-12", available: 550, total: 1650 },
      { isoMonth: "2027-01", available: 450, total: 1650 },
    ]);
  });
});

describe("getNetBetween", () => {
  const card = { id: "visa", userId: "u", name: "Visa", statementDay: 23, dueDay: 29, createdAt: NOW, updatedAt: NOW };
  const base = {
    subscriptions: [sub({}), sub({ id: "card", paymentMethod: "credit_card", creditCardId: "visa", amount: 7 })],
    incomes: [{ ...sub({ dayOfMonth: 15, amount: 1000 }) }],
    creditCards: [card],
    purchases: [],
  };

  it("counts days after the first up to and including the last", () => {
    expect(getNetBetween({ ...base, afterIso: "2026-10-10", untilIso: "2026-12-10" })).toBe(2000 - 200 - 14);
    expect(getNetBetween({ ...base, afterIso: "2026-12-10", untilIso: "2026-12-15" })).toBe(1000);
    expect(getNetBetween({ ...base, afterIso: "2026-12-10", untilIso: "2026-12-14" })).toBe(0);
    expect(getNetBetween({ ...base, afterIso: "2026-12-20", untilIso: "2027-01-10" })).toBe(-107);
    expect(getNetBetween({ ...base, afterIso: "2026-12-20", untilIso: "2026-12-20" })).toBe(0);
  });
});

describe("parseStoredAccounts", () => {
  it("keeps valid accounts and survives damaged data", () => {
    const valid = account({});
    const stored = JSON.stringify({ accounts: [valid, { ...valid, amount: "5" }, null], skipped: true });
    expect(parseStoredAccounts(stored)).toEqual({ accounts: [valid], skipped: true });
    expect([null, "", "{", "[]"].map(parseStoredAccounts)).toEqual(Array(4).fill({ accounts: [], skipped: false }));
  });

  it("allows only bank accounts to be overdrawn", () => {
    expect(isValidAccount(bank({ amount: -20 }))).toBe(true);
    expect(isValidAccount(account({ amount: -20 }))).toBe(false);
    expect(isValidAccount(account({ updatedOn: "2026-13-40" }))).toBe(false);
  });
});
