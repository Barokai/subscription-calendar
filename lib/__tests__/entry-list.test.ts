import { describe, expect, it } from "vitest";
import { type EntryFilter, getListEntries } from "../entry-list";
import type { Income } from "../incomes";
import type { Subscription } from "../subscriptions";

const sub = (fields: Partial<Subscription>) =>
  ({
    id: "s", name: "S", amount: 10, frequency: "monthly", dayOfMonth: 5, category: null,
    startDate: "2026-01-05", endDate: null, ...fields,
  }) as Subscription;

const subscriptions = [
  sub({ name: "Rent", amount: 900, category: "Home" }),
  sub({ name: "Café club", category: "Fun", dayOfMonth: 1 }),
  sub({ name: "Car insurance", amount: 1200, frequency: "yearly", category: "Car", startDate: "2026-07-01", dayOfMonth: 1 }),
  sub({ name: "Old phone", endDate: "2026-06-30" }),
];
const incomes = [sub({ name: "Job", amount: 2000, dayOfMonth: 28 }) as unknown as Income];

function names(filter: Partial<EntryFilter>): string[] {
  return getListEntries(subscriptions, incomes, { search: "", kind: "all", status: "active", sort: "name", ...filter }, "2026-12-25")
    .map((item) => item.entry.name);
}

describe("getListEntries", () => {
  it("lists active entries by name", () => {
    expect(names({})).toEqual(["Café club", "Car insurance", "Job", "Rent"]);
  });

  it("finds words in names and categories, without accents", () => {
    expect(names({ search: "cafe" })).toEqual(["Café club"]);
    expect(names({ search: " HOME rent " })).toEqual(["Rent"]);
    expect(names({ search: "rent car" })).toEqual([]);
  });

  it("filters by kind and status", () => {
    expect(names({ kind: "income" })).toEqual(["Job"]);
    expect(names({ status: "ended" })).toEqual(["Old phone"]);
    expect(names({ status: "all", kind: "expense" })).toHaveLength(4);
  });

  it("sorts by next payment and by yearly cost", () => {
    expect(names({ sort: "next", status: "all" })).toEqual(["Job", "Café club", "Rent", "Car insurance", "Old phone"]);
    expect(names({ sort: "cost" })).toEqual(["Job", "Rent", "Car insurance", "Café club"]);
  });
});
