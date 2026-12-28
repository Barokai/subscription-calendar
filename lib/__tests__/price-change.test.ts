import { describe, expect, it, vi } from "vitest";
import { getPriceChangeDate, planPriceChange, saveEntry } from "../price-change";

const TODAY = "2026-12-25";
type Entry = Parameters<typeof getPriceChangeDate>[0];
const entry = (fields: Partial<Entry> = {}): Entry => ({
  amount: 10, frequency: "monthly", dayOfMonth: 5, startDate: "2026-01-05", endDate: null, ...fields,
});

describe("getPriceChangeDate", () => {
  it.each<[string, Partial<Entry>, string | null]>([
    ["the next payment", {}, "2027-01-05"],
    ["the one after today's", { dayOfMonth: 25 }, "2027-01-25"],
    ["next year's for yearly entries", { frequency: "yearly" }, "2027-01-05"],
    ["nothing before the first payment", { startDate: "2027-02-05" }, null],
    ["nothing for ended entries", { endDate: "2026-12-31" }, null],
    ["nothing for single payments", { frequency: "once" }, null],
  ])("suggests %s", (_, fields, expected) => {
    expect(getPriceChangeDate(entry(fields), TODAY)).toBe(expected);
  });
});

describe("planPriceChange", () => {
  it("ends the old entry the day before the change", () => {
    expect(planPriceChange(entry(), entry({ amount: 12 }), "2027-01-01")).toEqual({
      previousEndDate: "2026-12-31",
      startDate: "2027-01-05",
    });
  });

  it("keeps the month of yearly and the weekday of weekly payments", () => {
    const yearly = entry({ frequency: "yearly", startDate: "2025-04-26", dayOfMonth: 26 });
    expect(planPriceChange(yearly, yearly, "2027-01-01")?.startDate).toBe("2027-04-26");
    const weekly = entry({ frequency: "weekly", startDate: "2026-12-07" });
    expect(planPriceChange(weekly, weekly, "2027-01-01")?.startDate).toBe("2027-01-04");
  });

  it("does not charge twice when the day changes too", () => {
    expect(planPriceChange(entry({ dayOfMonth: 3, startDate: "2026-01-03" }), entry({ dayOfMonth: 28 }), "2027-01-01")).toEqual({
      previousEndDate: "2026-12-31",
      startDate: "2027-01-28",
    });
  });

  it("splits nothing before the first payment or after the last", () => {
    expect(planPriceChange(entry(), entry(), "2026-01-05")).toBeNull();
    expect(planPriceChange(entry({ endDate: "2026-12-31" }), entry({ endDate: "2026-12-31" }), "2027-01-01")).toBeNull();
  });
});

describe("saveEntry", () => {
  const input = entry({ amount: 12 });

  it("changes everything without a date", async () => {
    const actions = { update: vi.fn(async () => {}), create: vi.fn(async () => {}) };
    await saveEntry(entry(), input, null, actions);
    expect(actions.update.mock.calls).toEqual([[input]]);
    expect(actions.create).not.toHaveBeenCalled();
  });

  it("ends the old entry and creates a new one", async () => {
    const actions = { update: vi.fn(async () => {}), create: vi.fn(async () => {}) };
    await saveEntry(entry(), input, "2027-01-01", actions);
    expect(actions.update.mock.calls).toEqual([[{ endDate: "2026-12-31" }]]);
    expect(actions.create.mock.calls).toEqual([[{ ...input, startDate: "2027-01-05" }]]);
  });

  it("reopens the old entry if the new one cannot be saved", async () => {
    const actions = { update: vi.fn(async () => {}), create: vi.fn(async () => { throw new Error("offline"); }) };
    await expect(saveEntry(entry(), input, "2027-01-01", actions)).rejects.toThrow("offline");
    expect(actions.update.mock.calls.at(-1)).toEqual([{ endDate: null }]);
  });
});
