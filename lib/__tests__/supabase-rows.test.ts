import { beforeEach, describe, expect, it, vi } from "vitest";
import { deleteRow, getRows, getUser, unwrap } from "../supabase/rows";

const db = vi.hoisted(() => ({ user: null as { id: string } | null, error: null as { message: string } | null, deleted: [] as string[] }));
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    auth: { getUser: async () => ({ data: { user: db.user }, error: null }) },
    from: (table: string) => ({
      select: () => ({ order: async (column: string) => ({ data: [`${table} by ${column}`], error: db.error }) }),
      delete: () => ({
        eq: async (column: string, value: string) => {
          db.deleted.push(`${table} ${column}=${value}`);
          return { error: db.error };
        },
      }),
    }),
  }),
}));

beforeEach(() => Object.assign(db, { user: null, error: null, deleted: [] }));

describe("rows of the database", () => {
  it("hands over the data, or throws the error", () => {
    expect(unwrap({ data: [1], error: null })).toEqual([1]);
    expect(() => unwrap({ data: null, error: { message: "refused" } })).toThrow("refused");
  });

  it("loads the rows in order, or says that it failed", async () => {
    await expect(getRows("incomes", "name")).resolves.toEqual(["incomes by name"]);
    db.error = { message: "refused" };
    await expect(getRows("incomes", "name")).rejects.toThrow("refused");
  });

  it("only gives a signed-in user", async () => {
    await expect(getUser()).rejects.toThrow("notSignedIn");
    db.user = { id: "me" };
    await expect(getUser()).resolves.toEqual({ id: "me" });
  });

  it("deletes one row, and says if that fails", async () => {
    await deleteRow("incomes", "1");
    expect(db.deleted).toEqual(["incomes id=1"]);
    db.error = { message: "refused" };
    await expect(deleteRow("incomes", "1")).rejects.toThrow("refused");
  });
});
