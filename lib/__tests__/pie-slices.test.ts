import { describe, expect, it } from "vitest";
import type { CardPurchase } from "../card-purchases";
import { getExpenseEntries, getExpenseTotal } from "../month-totals";
import { getLabelPoint, getSlicePath, getSlices, groupByCategory } from "../pie-slices";
import { en } from "../../locales/en";

describe("getSlices", () => {
  it("fills the circle in a month in which a shop refunded more than was spent there", () => {
    const purchases = [["Spar", 60], ["Billa", 40], ["Zalando", -25]].map(
      ([description, amount]) => ({ id: description, description, amount, purchaseDate: "2026-06-05", creditCardId: "visa" }) as CardPurchase
    );
    const entries = getExpenseEntries([], purchases, 5, 2026, en.purchaseCategories.names);
    expect(getExpenseTotal([], purchases, 5, 2026)).toBe(75);

    const slices = getSlices(entries, (entry) => entry.amount);
    expect(slices.map(({ item, percentage }) => [item.name, percentage])).toEqual([["Spar", 60], ["Billa", 40]]);
    expect(slices.map(({ startAngle, endAngle }) => [startAngle, endAngle])).toEqual([[0, 216], [216, 360]]);
  });

  it("returns nothing for an empty month", () => {
    expect(getSlices([], () => 0)).toEqual([]);
  });
});

const rounded = (values: number[]) => values.map((value) => Math.round(value * 100) / 100 + 0);

describe("getSlicePath", () => {
  const numbers = (startAngle: number, endAngle: number) =>
    rounded(getSlicePath({ startAngle, endAngle }).replace(/[A-Z]/g, "").trim().split(/\s+/).map(Number));

  it("goes from the center to the end of the slice and back to its start", () => {
    // Clockwise from the top: 90 degrees is on the right
    expect(numbers(0, 90)).toEqual([50, 50, 95, 50, 45, 45, 0, 0, 0, 50, 5]);
    expect(getSlicePath({ startAngle: 0, endAngle: 90 })).toMatch(/^M .* L .* A .* Z$/);
  });

  it("takes the long way for more than half of the circle", () => {
    const isLong = (endAngle: number) => numbers(0, endAngle)[7];
    expect([179, 180, 181, 270].map(isLong)).toEqual([0, 0, 1, 1]);
    // Depends on the size of the slice, not on where it is
    expect(numbers(180, 270)[7]).toBe(0);
  });
});

describe("getLabelPoint", () => {
  it("is in the middle of the slice", () => {
    expect(rounded(Object.values(getLabelPoint({ startAngle: 0, endAngle: 180 })))).toEqual([81.5, 50]);
    expect(rounded(Object.values(getLabelPoint({ startAngle: 180, endAngle: 360 })))).toEqual([18.5, 50]);
  });
});

describe("groupByCategory", () => {
  it("puts the largest category first and entries without one under another name", () => {
    const entry = (name: string, amount: number, category: string | null) => ({ name, amount, category });
    const groups = groupByCategory(
      [entry("Rent", 50, "Home"), entry("Car", 40, " Mobility "), entry("Train", 30, "Mobility"), entry("?", 5, null), entry("??", 1, " ")],
      "Other"
    );
    expect(groups.map(({ name, amount, items }) => [name, amount, items.map((item) => item.name)])).toEqual([
      ["Mobility", 70, ["Car", "Train"]], ["Home", 50, ["Rent"]], ["Other", 6, ["?", "??"]],
    ]);
  });
});
