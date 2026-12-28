import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildDemoSubscription, createSubscription, type SubscriptionInput, updateSubscription } from "../subscriptions";

type Row = Record<string, unknown>;
const db = vi.hoisted(() => ({ user: { id: "me" } as { id: string } | null, stored: {} as Row, cards: ["visa"], written: null as Row | null }));

/** As JSON, which leaves out what is undefined */
const asSent = (row: Row): Row => JSON.parse(JSON.stringify(row));

/** Answers like the database: with the stored row, or with what was written */
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    auth: { getUser: async () => ({ data: { user: db.user } }) },
    from: (table: string) => {
      const filters: Row = {};
      const query = {
        select: () => query,
        eq: (column: string, value: unknown) => { filters[column] = value; return query; },
        insert: (row: Row) => { db.written = asSent(row); return query; },
        update: (row: Row) => { db.written = asSent(row); return query; },
        single: async () => ({ data: { ...db.stored, ...db.written }, error: null }),
        maybeSingle: async () => ({
          data: table === "credit_cards" && filters.user_id === "me" && db.cards.includes(String(filters.id)) ? {} : null,
          error: null,
        }),
      };
      return query;
    },
  }),
}));

const input: SubscriptionInput = {
  name: "Netflix", amount: 12.99, currency: "EUR", frequency: "monthly", dayOfMonth: 5, startDate: "2026-01-05",
};
const row = {
  id: "1", user_id: "me", name: "Netflix", amount: "12.99", currency: "EUR", frequency: "monthly", payment_method: "bank",
  credit_card_id: null, day_of_month: 5, color: null, category: null, start_date: "2026-01-05", end_date: "2026-12-31",
};

beforeEach(() => Object.assign(db, { user: { id: "me" }, stored: { ...row }, written: null }));

describe("createSubscription", () => {
  it("saves a payment from the bank account unless a card is given", async () => {
    await expect(createSubscription(input)).resolves.toMatchObject({ amount: 12.99, paymentMethod: "bank", creditCardId: null });
    expect(db.written).toEqual({
      name: "Netflix", amount: 12.99, currency: "EUR", frequency: "monthly", payment_method: "bank", credit_card_id: null,
      day_of_month: 5, color: null, category: null, start_date: "2026-01-05", end_date: null, user_id: "me",
    });
    await createSubscription({ ...input, paymentMethod: "credit_card", creditCardId: "visa" });
    expect(db.written).toMatchObject({ payment_method: "credit_card", credit_card_id: "visa" });
  });

  it.each<[string, Partial<SubscriptionInput>]>([
    ["cardNotFound", { paymentMethod: "credit_card", creditCardId: "someone-elses" }],
    ["cardRequired", { paymentMethod: "credit_card" }],
    ["invalidAmount", { amount: 0 }],
  ])("saves nothing with %s", async (problem, fields) => {
    await expect(createSubscription({ ...input, ...fields })).rejects.toThrow(problem);
    expect(db.written).toBeNull();
  });

  it("needs a login", async () => {
    db.user = null;
    await expect(createSubscription(input)).rejects.toThrow("notSignedIn");
    await expect(updateSubscription("1", { amount: 5 })).rejects.toThrow("notSignedIn");
    expect(db.written).toBeNull();
  });
});

describe("updateSubscription", () => {
  it("writes only what is given", async () => {
    await expect(updateSubscription("1", { amount: 15, endDate: null })).resolves.toMatchObject({ name: "Netflix", amount: 15, endDate: null });
    expect(db.written).toEqual({ amount: 15, end_date: null });
  });

  it("can change every field", async () => {
    const all: SubscriptionInput = {
      name: "Prime", amount: 90, currency: "USD", frequency: "yearly", paymentMethod: "credit_card", creditCardId: "visa",
      dayOfMonth: 7, color: "00ff00", category: "Shopping", startDate: "2026-02-07", endDate: "2027-02-07",
    };
    await expect(updateSubscription("1", all)).resolves.toMatchObject(all);
    expect(Object.keys(db.written ?? {})).toHaveLength(11);
  });

  it("forgets the card when the payment moves to the bank account", async () => {
    Object.assign(db.stored, { payment_method: "credit_card", credit_card_id: "visa" });
    await updateSubscription("1", { paymentMethod: "bank" });
    expect(db.written).toEqual({ payment_method: "bank", credit_card_id: null });
  });

  it("checks a new end against the stored start", async () => {
    await expect(updateSubscription("1", { endDate: "2025-12-31" })).rejects.toThrow("endBeforeStart");
    await expect(updateSubscription("1", { startDate: "2027-01-05" })).rejects.toThrow("endBeforeStart");
    expect(db.written).toBeNull();
  });
});

describe("buildDemoSubscription", () => {
  it("fills in what the database would", () => {
    const [first, second] = [buildDemoSubscription(input), buildDemoSubscription(input)];
    expect(first).toMatchObject({ ...input, userId: "demo", paymentMethod: "bank", creditCardId: null, color: null, category: null, endDate: null });
    expect(first.id).not.toBe(second.id);
    expect(Date.parse(first.createdAt)).not.toBeNaN();
  });
});
