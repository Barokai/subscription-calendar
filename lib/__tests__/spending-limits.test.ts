import { describe, expect, it } from "vitest";
import type { CardPurchase } from "../card-purchases";
import { getAverageSpending, getIncompleteSources, getLimitProgress, getLimitShops, type SpendingLimit } from "../spending-limits";

const buy = (purchaseDate: string, description: string, amount: number, category: string | null = null) =>
  ({ purchaseDate, description, amount, category }) as CardPurchase;
const limit = (kind: "category" | "shop", target: string, amount: number) => ({ kind, target, amount }) as SpendingLimit;

describe("getLimitProgress", () => {
  const purchases = [
    buy("2026-12-01", "Amazon.de*AB12", 60),
    buy("2026-12-02", "AMZN Mktp DE", 50.1),
    buy("2026-12-05", "AMAZON REFUND", -10.1),
    buy("2026-12-06", "BILLA 123", 40),
    buy("2026-12-07", "Corner store", 20, "groceries"),
  ];

  it("counts purchases minus refunds per shop and category, most used first", () => {
    const result = getLimitProgress([limit("category", "groceries", 100), limit("shop", "Amazon", 80)], purchases);
    expect(result.map(({ limit: { target }, spent, left, share }) => [target, spent, left, share])).toEqual([
      ["Amazon", 100, -20, 1.25],
      ["groceries", 60, 40, 0.6],
    ]);
  });

  it("does not exceed a limit that is used up exactly", () => {
    const cents = [0.1, 0.2, 0.3].map((amount) => buy("2026-12-01", "Billa", amount));
    expect(getLimitProgress([limit("shop", "billa", 0.6)], cents)[0]).toMatchObject({ spent: 0.6, left: 0, share: 1 });
  });

  it("shows no progress if more was refunded than spent", () => {
    expect(getLimitProgress([limit("shop", "Amazon", 50)], [buy("2026-12-01", "Amazon", -30)])[0]).toMatchObject({
      spent: -30, left: 80, share: 0,
    });
  });
});

describe("getAverageSpending", () => {
  const amazon = { kind: "shop", target: "Amazon" } as const;
  const today = new Date(2027, 1, 10);

  it("uses complete months since the first purchase, also those without this shop", () => {
    const purchases = [
      buy("2026-11-20", "Billa", 5), buy("2026-12-31", "Amazon", 90), buy("2027-01-01", "Amazon", 30),
      buy("2027-02-01", "Amazon", 999),
    ];
    expect(getAverageSpending(purchases, amazon, today)).toBe(40);
  });

  it("looks back twelve months at most", () => {
    expect(getAverageSpending([buy("2026-01-31", "Amazon", 999), buy("2026-02-01", "Amazon", 120)], amazon, today)).toBe(10);
  });

  it("is unknown without a complete month", () => {
    expect(getAverageSpending([], amazon, today)).toBeNull();
    expect(getAverageSpending([buy("2027-02-01", "Amazon", 5)], amazon, today)).toBeNull();
  });
});

describe("getIncompleteSources", () => {
  const purchases = [
    ["a", "2026-11-30"], ["a", "2026-12-08"], ["b", "2026-12-23"], [null, "2026-12-01"], [null, "2026-12-28"],
  ].map(([creditCardId, purchaseDate]) => ({ creditCardId, purchaseDate }) as CardPurchase);

  it("names the newest day per card and account, the oldest first, without days to come", () => {
    expect(getIncompleteSources(purchases, 11, 2026, "2026-12-26")).toEqual([
      { creditCardId: null, date: "2026-12-01" },
      { creditCardId: "a", date: "2026-12-08" },
      { creditCardId: "b", date: "2026-12-23" },
    ]);
  });

  it("leaves out what reaches the end of the month", () => {
    expect(getIncompleteSources(purchases, 10, 2026, "2026-12-26")).toEqual([]);
  });
});

describe("getLimitShops", () => {
  it("lists each shop once, most purchases first, without mere refunds", () => {
    const purchases = [
      buy("2026-12-01", "Billa 12", 5), buy("2026-12-01", "Amazon", 5), buy("2026-12-02", "AMZN Mktp", 5),
      buy("2026-12-03", "Generali Versicherung", -50),
    ];
    expect(getLimitShops(purchases)).toEqual(["Amazon", "Billa"]);
    expect(getLimitShops(purchases, 1)).toEqual(["Amazon"]);
  });
});
