import { describe, expect, it } from "vitest";
import { hasMonthWithoutYear, parseCsv, parsePivotCsv } from "../csv-import";
import { getMonthlyAmount } from "../frequency-utils";
import type { Income } from "../incomes";
import type { Subscription } from "../subscriptions";
import { getNewRowIndexes, getPriceVersions, pivotToIncomeInputs, pivotToSubscriptionInputs } from "../import-inputs";

const parseRow = (csv: string, year = 2026) => parsePivotCsv(parseCsv(csv), year)[0];
const SPLIT = { dayOfMonth: 15, keepPriceChanges: true };

describe("pivot columns", () => {
  it("uses the chosen year for months without one", () => {
    const row = parseRow("Beschreibung;Häufigkeit;Jänner;Februar\nStrom;Monatlich;10;10", 2026);
    expect(row.startDate).toBe("2026-01-01");
  });

  it("keeps the year of the header if there is one", () => {
    expect(parseRow("Name;Interval;Jan 2024\nA;monthly;10", 2026).startDate).toBe("2024-01-01");
  });

  it("detects whether a year has to be chosen", () => {
    expect(hasMonthWithoutYear(["Name", "Jänner", "Summe"])).toBe(true);
    expect(hasMonthWithoutYear(["Name", "Jan 2026", "02/2026", "2026-03"])).toBe(false);
  });

  it("reads day and card columns, and ignores invalid days", () => {
    const rows = parsePivotCsv(
      parseCsv("Beschreibung;Häufigkeit;Tag;Karte;Jan 2026\nA;Monatlich;15;Visa;10\nB;Monatlich;31.;;10\nC;Monatlich;32;;10")
    );
    expect(rows.map((r) => [r.dayOfMonth, r.paymentMethodText])).toEqual([[15, "Visa"], [31, ""], [null, ""]]);
  });

  it("does not take a billing day column for the interval", () => {
    const row = parseRow("Name;Billing day;Interval;Jan 2026\nA;12;yearly;10");
    expect(row).toMatchObject({ dayOfMonth: 12, frequency: "yearly" });
  });
});

describe("interval without an interval column", () => {
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const infer = (paid: number[]) =>
    parseRow(`Name;${MONTHS.map((m) => `${m} 2026`).join(";")}\nA;${MONTHS.map((_, i) => (paid.includes(i + 1) ? "10" : "")).join(";")}`).frequency;

  it.each([
    [[1, 2, 3, 4], "monthly"],
    [[1, 2], "monthly"],
    [[1, 4, 7, 10], "quarterly"],
    [[2, 5], "quarterly"],
    [[5, 11], "biannually"],
    [[6], "yearly"],
  ])("reads payments in months %j as %s", (paid, expected) => {
    expect(infer(paid)).toBe(expected);
  });
});

describe("getPriceVersions", () => {
  it("returns a single open version for a constant price", () => {
    const row = parseRow("Name;Interval;Jan 2026;Feb 2026\nA;monthly;10;10");
    expect(getPriceVersions(row)).toEqual([
      { amount: 10, frequency: "monthly", startDate: "2026-01-01", endDate: null },
    ]);
  });

  it("ends a version on the day before the next price", () => {
    const row = parseRow("Name;Interval;Jan 2026;Feb 2026;Mar 2026;Apr 2026\nA;monthly;10;10;20;10");
    expect(getPriceVersions(row)).toEqual([
      { amount: 10, frequency: "monthly", startDate: "2026-01-01", endDate: "2026-02-28" },
      { amount: 20, frequency: "monthly", startDate: "2026-03-01", endDate: "2026-03-31" },
      { amount: 10, frequency: "monthly", startDate: "2026-04-01", endDate: null },
    ]);
  });
});

describe("pivotToSubscriptionInputs", () => {
  const totals = (csv: string, dayOfMonth: number) => {
    const inputs = pivotToSubscriptionInputs(parseRow(csv), { dayOfMonth, keepPriceChanges: true, creditCardId: null });
    return Array.from({ length: 12 }, (_, month) =>
      inputs.reduce((sum, input) => sum + getMonthlyAmount({ ...input, endDate: input.endDate ?? null }, month, 2026), 0)
    );
  };

  it.each([1, 15, 31])("charges exactly the amounts of the sheet on day %i", (day) => {
    const header = "Name;Interval;" + ["Jan", "Feb", "Mar", "Apr", "May", "Jun"].map((m) => `${m} 2026`).join(";");
    expect(totals(`${header}\nA;monthly;10;10;20;20;20;30`, day)).toEqual([10, 10, 20, 20, 20, 30, 30, 30, 30, 30, 30, 30]);
    expect(totals(`${header}\nA;quarterly;100;;;120;;`, day)).toEqual([100, 0, 0, 120, 0, 0, 120, 0, 0, 120, 0, 0]);
    expect(totals(`${header}\nA;;10;10;20;20;;`, day)).toEqual([10, 10, 20, 20, 0, 0, 0, 0, 0, 0, 0, 0]);
  });

  it("creates one entry with the average if price changes are not kept", () => {
    const row = parseRow("Name;Interval;Jan 2026;Feb 2026\nA;monthly;10;20");
    const inputs = pivotToSubscriptionInputs(row, { dayOfMonth: 3, keepPriceChanges: false, creditCardId: "card-1" });
    expect(inputs).toHaveLength(1);
    expect(inputs[0]).toMatchObject({
      amount: 15, startDate: "2026-01-01", endDate: null, dayOfMonth: 3, paymentMethod: "credit_card", creditCardId: "card-1",
    });
  });
});

describe("months of a full-year sheet", () => {
  const HEADER = "Name;Interval;" + Array.from({ length: 12 }, (_, i) => `2026-${String(i + 1).padStart(2, "0")}`).join(";");
  const year = (amounts: Record<number, number>) => Array.from({ length: 12 }, (_, i) => amounts[i + 1] ?? 0);
  const monthly = (amount: number, from = 1, to = 12) =>
    Object.fromEntries(Array.from({ length: to - from + 1 }, (_, i) => [from + i, amount]));

  /** Imports one row of a sheet in which other rows are paid until December. */
  const importRow = (interval: string, amounts: Record<number, number>, keepPriceChanges = true) => {
    const cells = year(amounts).map((amount) => amount || "").join(";");
    const row = parseRow(`${HEADER}\nA;${interval};${cells}\nRent;monthly;${year(monthly(1)).join(";")}`);
    const inputs = pivotToSubscriptionInputs(row, { dayOfMonth: 31, keepPriceChanges, creditCardId: null });
    const charged = (y: number) =>
      Array.from({ length: 12 }, (_, month) =>
        inputs.reduce((sum, input) => sum + getMonthlyAmount({ ...input, endDate: input.endDate ?? null }, month, y), 0)
      );
    return { inputs, in2026: charged(2026), in2027: charged(2027) };
  };

  it.each<[string, string, Record<number, number>, Record<number, number>]>([
    ["ends after the last payment", "Monatlich", monthly(69, 1, 7), {}],
    ["leaves out skipped months", "Monatlich", { 1: 3, 2: 10, ...monthly(10, 6) }, monthly(10)],
    ["ends a series before a late payment", "Monatlich", { ...monthly(40, 1, 5), 8: 47 }, {}],
    ["reads 6-monatlich as twice a year", "6-monatlich", { 4: 100, 10: 100 }, { 4: 100, 10: 100 }],
    ["repeats several yearly payments", "Jährlich", { 1: 30, 3: 60, 9: 60 }, { 1: 30, 3: 60, 9: 60 }],
    ["treats a yearly row paid every month as monthly", "Jährlich", { 1: 31, ...monthly(3, 2) }, monthly(3)],
    ["keeps a single yearly payment going", "Jährlich", { 3: 25 }, { 3: 25 }],
    ["handles a quarterly payment that came late", "Quartal", { 1: 5, 4: 5, 8: 5, 10: 5 }, { 1: 5, 4: 5, 7: 5, 10: 5 }],
  ])("%s", (_name, interval, amounts, next) => {
    const { in2026, in2027 } = importRow(interval, amounts);
    expect(in2026).toEqual(year(amounts));
    expect(in2027).toEqual(year(next));
  });

  it("leaves out skipped months also with the average", () => {
    const { inputs, in2026 } = importRow("Monatlich", { 1: 10, 2: 20, 6: 30, 7: 40 }, false);
    expect(inputs).toHaveLength(2);
    expect(in2026).toEqual(year({ 1: 15, 2: 15, 6: 35, 7: 35 }));
  });

  it("does not end anything because the last months of the sheet are not filled in yet", () => {
    const row = parseRow(`${HEADER}\nA;Monatlich;10;10;10;;;;;;;;;`);
    expect(getPriceVersions(row)).toMatchObject([{ amount: 10, endDate: null }]);
  });
});

describe("pivotToIncomeInputs", () => {
  it("keeps interval and price changes", () => {
    const row = parseRow("Name;Interval;Jan 2026;Feb 2026\nSalary;monthly;3000;3100");
    expect(pivotToIncomeInputs(row, SPLIT).map((i) => [i.amount, i.frequency, i.startDate, i.endDate])).toEqual([
      [3000, "monthly", "2026-01-01", "2026-01-31"],
      [3100, "monthly", "2026-02-01", null],
    ]);
  });

  it("creates one-time incomes if there is no interval", () => {
    const row = parseRow("Name;Interval;Jun 2026;Nov 2026\nBonus;;3000;3100");
    expect(pivotToIncomeInputs(row, SPLIT).map((i) => [i.amount, i.frequency, i.startDate])).toEqual([
      [3000, "once", "2026-06-01"],
      [3100, "once", "2026-11-01"],
    ]);
  });
});

describe("getNewRowIndexes", () => {
  const rows = parsePivotCsv(parseCsv("Name;Interval;Jan 2026\nSalary;monthly;1000\nNetflix;monthly;10\nNew;monthly;5"));
  const stored = { subscriptions: [{ name: "netflix", category: null } as Subscription], incomes: [{ name: " SALARY " } as Income] };

  it("leaves out what is already stored as the chosen type", () => {
    expect(getNewRowIndexes(rows, "expenses", stored)).toEqual([0, 2]);
    expect(getNewRowIndexes(rows, "income", stored)).toEqual([1, 2]);
  });
});
