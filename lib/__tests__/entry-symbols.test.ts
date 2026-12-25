import { describe, expect, it } from "vitest";
import { getEntrySymbol, INCOME_CATEGORY } from "../entry-symbols";

describe("getEntrySymbol", () => {
  it.each([
    ["Haushaltsversicherung", "Haus", "shield"],
    ["Gemeindeabgaben (Kanal, Wasser, Müll)", "Gemeinde", "townHall"],
    ["Krypto (Bank, 1. Rate)", "Sparen", "bitcoin"],
    ["Amazon Prime", "Shopping", "cart"],
    ["Electricity", null, "bolt"],
  ])("takes the symbol of %s from the name", (name, category, symbol) => {
    expect(getEntrySymbol(name, category)).toBe(symbol);
  });

  it.each([
    ["Tina", "Handy", "phone"],
    ["Peter", INCOME_CATEGORY, "cash"],
    ["Fitti", "Health & Fitness", "dumbbell"],
    ["Taxi Mama", "Kinder", "child"],
  ])("falls back to the category for %s", (name, category, symbol) => {
    expect(getEntrySymbol(name, category)).toBe(symbol);
  });

  it("lets the category decide for ambiguous names", () => {
    expect([getEntrySymbol("Miete"), getEntrySymbol("Mini Miete", "Auto")]).toEqual(["home", "car"]);
    expect([getEntrySymbol("Kinder"), getEntrySymbol("Kinder", "Handy")]).toEqual(["child", "phone"]);
  });

  it("does not find short words inside others", () => {
    expect([getEntrySymbol("Automatic"), getEntrySymbol("Essential", ""), getEntrySymbol("Acme", null)]).toEqual([null, null, null]);
  });
});
