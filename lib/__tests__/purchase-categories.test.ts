import { describe, expect, it } from "vitest";
import type { CardPurchase } from "../card-purchases";
import {
  getCategorySpending,
  getMerchant,
  getPurchaseCategory,
  getPurchasesOfMerchant,
  guessPurchaseCategory,
  inheritCategories,
} from "../purchase-categories";

const purchase = (description: string, amount = 10, category: string | null = null) =>
  ({ id: description, description, amount, category, creditCardId: "visa", purchaseDate: "2026-06-01", currency: "EUR" }) as CardPurchase;

describe("getMerchant", () => {
  it.each([
    ["Spar Dankt 4512", "Spar"],
    ["AMZN Mktp DE*AB1CD2EF3", "Amazon"],
    ["WWW.AMAZON.* XY1234", "Amazon"],
    ["PAYPAL *STEAM GAMES", "STEAM GAMES"],
    ["SumUp *Corner Bakery GmbH", "Corner Bakery"],
    ["Pizza Roma 12 Wien", "Pizza Roma"],
    ["RESORT RISTOR..", "RESORT RISTOR"],
    ["TAXI.EU2607041306", "TAXI.EU"],
    ["1202", "1202"],
  ])("reads %s as %s", (description, expected) => {
    expect(getMerchant(description)).toBe(expected);
  });
});

describe("guessPurchaseCategory", () => {
  it.each([
    ["Spar Dankt 4512", "groceries"],
    ["Sparkasse Linz", "fees"],
    ["RESTAURANT ABC", "restaurants"],
    ["Pharmacy", "health"],
    ["GARAGE KLINIK", "transport"],
    ["Bookshop", "shopping"],
    ["Fuel station", "transport"],
    ["Train ticket", "transport"],
    ["WIEN TICKET ONLINE", "leisure"],
    ["Something else", "other"],
  ])("puts %s into %s", (description, expected) => {
    expect(guessPurchaseCategory(description)).toBe(expected);
  });
});

it("prefers the chosen category, but only if it is known", () => {
  expect(getPurchaseCategory(purchase("Spar", 1, "leisure"))).toBe("leisure");
  expect(getPurchaseCategory(purchase("Spar", 1, "removed"))).toBe("groceries");
});

it("finds all purchases from a shop", () => {
  const all = [purchase("Spar Dankt 1"), purchase("SPAR DANKT 22"), purchase("Interspar")];
  expect(getPurchasesOfMerchant(all, "Spar 3").map((p) => p.id)).toEqual(["Spar Dankt 1", "SPAR DANKT 22"]);
});

it("gives new purchases the category chosen for their shop", () => {
  const existing = [
    purchase("Tasty 1", 1, "restaurants"), purchase("Tasty 2", 1, "restaurants"),
    purchase("Amazon A", 1, "home"), purchase("Amazon B", 1, null),
  ];
  const inputs = [purchase("Tasty 3"), purchase("Amazon C"), purchase("New")];
  expect(inheritCategories(inputs, existing).map((p) => p.category)).toEqual(["restaurants", null, null]);
});

it("adds up categories and shops, with refunds", () => {
  const spending = getCategorySpending([purchase("Spar 1", 30), purchase("SPAR 2", 20), purchase("Billa", 5), purchase("Amazon X", 100), purchase("AMZN Mktp DE", -60)]);
  expect(spending.map((c) => [c.category, c.total])).toEqual([["groceries", 55], ["shopping", 40]]);
  expect(spending[0].merchants).toEqual([{ name: "Spar", total: 50, count: 2 }, { name: "Billa", total: 5, count: 1 }]);
});
