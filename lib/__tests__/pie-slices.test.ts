import { describe, expect, it } from "vitest";
import type { CardPurchase } from "../card-purchases";
import { getExpenseEntries, getExpenseTotal } from "../month-totals";
import { getSlices } from "../pie-slices";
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
