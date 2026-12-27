import { describe, expect, it } from "vitest";
import type { CardPurchase } from "../card-purchases";
import { getCategoryQuestions, inheritCategories } from "../category-questions";

const card = (description: string, category: string | null = null, amount = 30) =>
  ({ id: description, description, amount, category, creditCardId: "visa", purchaseDate: "2026-06-01", currency: "EUR" }) as CardPurchase;
const bank = (description: string, category: string | null = null, amount = 30) =>
  ({ ...card(description, category, amount), creditCardId: null });

describe("inheritCategories", () => {
  const inherit = (input: CardPurchase, existing: CardPurchase[]) => inheritCategories([input], existing)[0].category;

  it("takes the category chosen for the shop, if it is always the same", () => {
    const existing = [card("Tasty 1", "restaurants"), card("Tasty 2", "restaurants"), card("Amazon A", "home"), card("Amazon B")];
    expect(inherit(card("Tasty 3"), existing)).toBe("restaurants");
    expect(inherit(card("Amazon C"), existing)).toBeNull();
    expect(inherit(card("New"), existing)).toBeNull();
  });

  it("knows a shop with and without its town", () => {
    expect(inherit(card("TASTY LINZ 4020"), [card("Tasty", "restaurants")])).toBe("restaurants");
    expect(inherit(card("Tasty"), [card("Tasty Linz", "restaurants")])).toBe("restaurants");
    // Contradicting, known by a rule, part of a word, too short
    expect(inherit(card("Tasty"), [card("Tasty Linz", "restaurants"), card("Tasty Wien", "groceries")])).toBeNull();
    expect(inherit(card("Tasty Hotel"), [card("Tasty", "restaurants")])).toBeNull();
    expect(inherit(card("Tastyland"), [card("Tasty", "restaurants")])).toBeNull();
    expect(inherit(card("Abc Linz"), [card("Abc", "restaurants")])).toBeNull();
  });

  it("does not decide by the surname", () => {
    expect(inherit(bank("Erika Muster · Trip"), [bank("Max Muster · Party", "family")])).toBeNull();
  });
});

describe("getCategoryQuestions", () => {
  const ask = (...purchases: CardPurchase[]) =>
    getCategoryQuestions(purchases).map(({ name, total, suggestion }) => [name, total, suggestion]);

  it("asks for people and unknown shops, but not for small amounts in shops", () => {
    expect(ask(
      card("Xyzzy", null, 15), card("Xyzzy 2", null, 10), card("Plugh", null, 19), card("Spar", null, 80),
      bank("Erika Muster · Tea", null, 5), bank("Max Muster · Party", null, -60), card("Answered", "other", 90),
    )).toEqual([["Max Muster", -60, null], ["Xyzzy", 25, null], ["Erika Muster", 5, null]]);
  });

  it("suggests what was chosen for others with the same surname", () => {
    const chosen = bank("Max Muster jun. · Party", "family");
    expect(ask(chosen, bank("Erika Muster · Trip"))).toEqual([["Erika Muster", 30, "family"]]);
    expect(ask(chosen, bank("Eva Muster · Fuel", "transport"), bank("Erika Muster · Trip"))).toEqual([["Erika Muster", 30, null]]);
  });

  it("suggests by the purpose or a related shop", () => {
    expect(ask(bank("Erika Muster · Klassenkasse"))).toEqual([["Erika Muster", 30, "kids"]]);
    expect(ask(bank("Erika Lidl · Willhaben"))).toEqual([["Erika Lidl", 30, "shopping"]]);
    expect(ask(bank("Erika Lidl · Party"))).toEqual([["Erika Lidl", 30, null]]);
    expect(ask(card("Tasty Linz", "restaurants"), card("Tasty"))).toEqual([["Tasty", 30, "restaurants"]]);
  });

  it("collects the purposes and purchases", () => {
    expect(getCategoryQuestions([bank("Erika Muster · Tea"), bank("Erika Muster · Cake"), bank("Erika Muster · Tea")])[0])
      .toMatchObject({ details: "Tea, Cake", ids: ["Erika Muster · Tea", "Erika Muster · Cake", "Erika Muster · Tea"] });
  });
});
