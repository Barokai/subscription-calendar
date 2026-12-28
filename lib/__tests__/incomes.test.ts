import { beforeEach, describe, expect, it, vi } from "vitest";
import { createIncomes, type IncomeInput } from "../incomes";

type Row = { name: string; user_id: string };
const stored: Row[] = [];

// Like the database: one request is saved completely or not at all.
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    auth: { getUser: async () => ({ data: { user: { id: "me" } } }) },
    from: () => ({
      insert: (rows: Row | Row[]) => ({
        select: async () => {
          const added = [rows].flat();
          if (added.some(({ name }) => name === "rejected")) {
            return { data: null, error: { message: "check constraint" } };
          }
          stored.push(...added);
          return { data: added, error: null };
        },
      }),
    }),
  }),
}));

const income = (name: string): IncomeInput => ({
  name, amount: 100, currency: "EUR", frequency: "once", dayOfMonth: 1, startDate: "2026-01-01", endDate: "2026-01-01",
});

describe("createIncomes", () => {
  beforeEach(() => { stored.length = 0; });

  it("returns all saved incomes", async () => {
    const created = await createIncomes([income("Salary"), income("Bonus")]);
    expect(created.map(({ name, userId }) => [name, userId])).toEqual([["Salary", "me"], ["Bonus", "me"]]);
  });

  it("saves nothing if one is invalid", async () => {
    await expect(createIncomes([income("Salary"), { ...income("Bonus"), amount: -1 }])).rejects.toMatchObject({ code: "invalidAmount" });
    expect(stored).toEqual([]);
  });

  it("saves nothing if one is rejected, so that a second try makes no duplicates", async () => {
    await expect(createIncomes([income("Salary"), income("rejected")])).rejects.toThrow();
    await createIncomes([income("Salary")]);
    expect(stored.map(({ name }) => name)).toEqual(["Salary"]);
  });
});
