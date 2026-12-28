import { beforeEach, describe, expect, it, vi } from "vitest";
import { createCardPurchases, deletePurchasesOfCard, getCardPurchases, updatePurchaseCategory } from "../card-purchases";
import { createCreditCard, deleteCreditCard, updateCreditCard } from "../credit-cards";
import { createIncomes, getIncomes, updateIncome } from "../incomes";
import { createShare, getSharesOwnedByMe } from "../shares";
import { createSpendingLimit, updateSpendingLimit } from "../spending-limits";

/** Every request as text, with its rows as they are sent; answered with what is in `answers`, or with one row */
const db = vi.hoisted(() => ({ requests: [] as string[], answers: [] as unknown[] }));
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    auth: { getUser: async () => ({ data: { user: { id: "me", email: "Me@example.com" } } }) },
    from: (table: string) => {
      const steps = [table];
      const answer = () => {
        db.requests.push(steps.join(" "));
        return { data: db.answers.shift() ?? { id: "1" }, error: null };
      };
      const request: object = new Proxy({}, {
        get: (_, step: string) => {
          if (step === "then") {
            return (done: (value: unknown) => void) => done(answer());
          }
          return (...args: unknown[]) => {
            steps.push(`${step}(${args.map((arg) => JSON.stringify(arg)).join(",")})`);
            return request;
          };
        },
      });
      return request;
    },
  }),
}));

beforeEach(() => Object.assign(db, { requests: [], answers: [] }));

describe("incomes", () => {
  const input = { name: "Salary", amount: 10, currency: "EUR", frequency: "monthly", dayOfMonth: 25, startDate: "2026-01-25" } as const;

  it("saves several in one request, for the user", async () => {
    db.answers = [[{ id: "1" }, { id: "2" }]];
    expect(await createIncomes([input, { ...input, name: "Bonus" }])).toHaveLength(2);
    expect(db.requests).toHaveLength(1);
    expect(db.requests[0]).toContain('"name":"Bonus"');
    expect(db.requests[0].match(/"user_id":"me"/g)).toHaveLength(2);
    expect(db.requests[0]).toContain('"end_date":null');
  });

  it("reads rows from before there was a frequency: once if they end on the first day, or else monthly", async () => {
    const start_date = "2026-01-25";
    db.answers = [[{ start_date, end_date: start_date }, { start_date, end_date: null }, { start_date, end_date: null, frequency: "yearly" }]];
    expect((await getIncomes()).map(({ frequency }) => frequency)).toEqual(["once", "monthly", "yearly"]);
  });

  it("changes only what is given, and can remove the end", async () => {
    await updateIncome("7", { amount: 12, endDate: null });
    expect(db.requests).toEqual(['incomes update({"amount":12,"end_date":null}) eq("id","7") select() single()']);
    await expect(updateIncome("7", { amount: 0 })).rejects.toThrow("invalidAmount");
  });
});

describe("credit cards", () => {
  it("refuses an empty name and impossible days", async () => {
    await expect(createCreditCard({ name: " ", statementDay: 1, dueDay: 5 })).rejects.toThrow("nameRequired");
    await expect(createCreditCard({ name: "Visa", statementDay: 0, dueDay: 5 })).rejects.toThrow("invalidDay");
    await expect(updateCreditCard("7", { dueDay: 32 })).rejects.toThrow("invalidDay");
    expect(db.requests).toEqual([]);
  });

  it("saves a new card and changes only what is given", async () => {
    await createCreditCard({ name: " Visa ", statementDay: 1, dueDay: 5 });
    await updateCreditCard("7", { name: " Gold " });
    await updateCreditCard("7", { statementDay: 3 });
    expect(db.requests).toEqual([
      'credit_cards insert({"name":"Visa","statement_day":1,"due_day":5,"user_id":"me"}) select() single()',
      'credit_cards update({"name":"Gold"}) eq("id","7") select() single()',
      'credit_cards update({"statement_day":3}) eq("id","7") select() single()',
    ]);
  });

  it("deletes a card only if no expense uses it", async () => {
    db.answers = [[{ id: "expense" }]];
    await expect(deleteCreditCard("7")).rejects.toThrow("cardInUse");
    expect(db.requests).toHaveLength(1);
    db.answers = [[]];
    await deleteCreditCard("7");
    expect(db.requests.at(-1)).toBe('credit_cards delete() eq("id","7")');
  });
});

describe("shares", () => {
  it.each([["", "emailRequired"], ["someone", "invalidEmail"], [" ME@example.com", "ownEmail"]])("refuses %j", async (viewerEmail, code) => {
    await expect(createShare({ viewerEmail })).rejects.toThrow(code);
    expect(db.requests).toEqual([]);
  });

  it("saves the address in lower case, only to read", async () => {
    await createShare({ viewerEmail: " Friend@Example.com " });
    expect(db.requests).toEqual(['subscription_shares insert({"owner_user_id":"me","viewer_email":"friend@example.com","role":"viewer"}) select() single()']);
  });

  it("lists only what the user shares, not what is shared with them", async () => {
    db.answers = [[]];
    await getSharesOwnedByMe();
    expect(db.requests[0]).toContain('eq("owner_user_id","me")');
  });
});

describe("card purchases", () => {
  const input = { creditCardId: "7", purchaseDate: "2026-02-01", description: " Shop ", amount: -3, currency: "EUR" };

  it.each([
    [{ creditCardId: "" }, "cardRequired"],
    [{ description: " " }, "descriptionRequired"],
    [{ amount: 0 }, "zeroAmount"],
    [{ purchaseDate: "2026-02-30" }, "invalidDate"],
  ])("refuses all if one has %j", async (wrong, code) => {
    await expect(createCardPurchases([input, { ...input, ...wrong }])).rejects.toThrow(code);
    expect(db.requests).toEqual([]);
  });

  it("saves refunds, and purchases without a card", async () => {
    await createCardPurchases([input, { ...input, creditCardId: null, category: "Food" }]);
    expect(db.requests[0]).toContain('{"credit_card_id":"7","purchase_date":"2026-02-01","description":"Shop","amount":-3,"currency":"EUR","user_id":"me"}');
    expect(db.requests[0]).toContain('"credit_card_id":null');
    expect(db.requests[0]).toContain('"category":"Food"');
  });

  it("loads more than the database returns at once", async () => {
    db.answers = [Array.from({ length: 1000 }, (_, id) => ({ id })), [{ id: "last", category: "Food" }]];
    const purchases = await getCardPurchases();
    expect(purchases).toHaveLength(1001);
    expect([purchases[0].category, purchases[1000].category]).toEqual([null, "Food"]);
    expect(db.requests.map((request) => request.split(" ").at(-1))).toEqual(["range(0,999)", "range(1000,1999)"]);
  });

  it("changes the category of many in parts", async () => {
    const ids = Array.from({ length: 101 }, (_, i) => `p${i}`);
    await updatePurchaseCategory(ids.slice(0, 100), "Food");
    expect(db.requests).toHaveLength(1);
    db.requests = [];
    await updatePurchaseCategory(ids, "Food");
    expect(db.requests).toHaveLength(2);
    expect(db.requests[1]).toBe('card_purchases update({"category":"Food"}) in("id",["p100"])');
  });

  it("deletes those of a card, or those without one", async () => {
    await deletePurchasesOfCard("7");
    await deletePurchasesOfCard(null);
    expect(db.requests).toEqual(['card_purchases delete() eq("credit_card_id","7")', 'card_purchases delete() is("credit_card_id",null)']);
  });
});

describe("spending limits", () => {
  it("needs an amount and something to limit", async () => {
    await expect(createSpendingLimit({ kind: "shop", target: "Shop", amount: 0 })).rejects.toThrow("invalidAmount");
    await expect(createSpendingLimit({ kind: "shop", target: " ", amount: 5 })).rejects.toThrow("limitTargetRequired");
    await expect(updateSpendingLimit("7", -1)).rejects.toThrow("invalidAmount");
    expect(db.requests).toEqual([]);
    await updateSpendingLimit("7", 5);
    expect(db.requests).toEqual(['spending_limits update({"amount":5}) eq("id","7") select() single()']);
  });
});
