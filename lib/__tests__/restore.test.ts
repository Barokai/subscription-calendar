import { beforeEach, describe, expect, it, vi } from "vitest";
import { mockAccounts, mockCardPurchases, mockCreditCards, mockIncomes, mockSpendingLimits, mockSubscriptions } from "@/data/mock-subscriptions";
import { createBackupJson, type BackupData } from "../backup";
import { buildRestoreRows, parseBackup, restoreBackup, RestoreError } from "../restore";

type Row = { id: string; user_id: string };
const server = vi.hoisted(() => ({
  tables: {} as Record<string, Row[]>,
  failInsert: "",
  failDelete: false,
}));

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    auth: { getUser: async () => ({ data: { user: { id: "me" } } }) },
    from: (table: string) => ({
      select: () => ({
        eq: (_: string, userId: string) => ({
          limit: async () => ({ data: server.tables[table].filter((r) => r.user_id === userId), error: null }),
        }),
      }),
      insert: async (rows: Row[]) => {
        // The failing request still arrives, as after a lost connection
        server.tables[table].push(...rows);
        return { error: server.failInsert === table ? { message: "lost" } : null };
      },
      delete: () => ({
        in: async (_: string, ids: string[]) => {
          if (server.failDelete) { return { error: { message: "lost" } }; }
          server.tables[table] = server.tables[table].filter((r) => !ids.includes(r.id));
          return { error: null };
        },
      }),
    }),
  }),
}));

const data: BackupData = {
  subscriptions: mockSubscriptions,
  incomes: mockIncomes,
  creditCards: mockCreditCards,
  cardPurchases: mockCardPurchases,
  spendingLimits: mockSpendingLimits,
  accounts: mockAccounts,
};
const json = createBackupJson(data, new Date("2026-12-25T10:00:00Z"));
const codeOf = (text: string) => {
  try {
    parseBackup(text);
    return "ok";
  } catch (err) {
    return String((err as RestoreError).message);
  }
};
const change = (edit: (file: Record<string, any>) => void) => { // oxlint-disable-line typescript/no-explicit-any
  const file = JSON.parse(json);
  edit(file);
  return JSON.stringify(file);
};

describe("parseBackup", () => {
  it("returns exactly what was backed up", () => {
    expect(parseBackup(json)).toEqual({ exportedAt: "2026-12-25T10:00:00.000Z", data });
  });

  it("accepts backups from before card purchases and limits existed", () => {
    expect(parseBackup(change((f) => { delete f.cardPurchases; })).data.cardPurchases).toEqual([]);
    expect(parseBackup(change((f) => { delete f.spendingLimits; })).data.spendingLimits).toEqual([]);
    expect(parseBackup(change((f) => { delete f.accounts; })).data.accounts).toEqual([]);
  });

  it("rejects other files, newer versions and missing lists", () => {
    expect(["", "null", "[]", "{}", '{"app":"other"}'].map(codeOf)).toEqual(Array(5).fill("unreadable"));
    expect(codeOf(change((f) => { f.version = 2; }))).toBe("newerVersion");
    expect(codeOf(change((f) => { delete f.incomes; }))).toBe("unreadable");
  });

  it("names the first invalid entry", () => {
    expect(codeOf(change((f) => { f.subscriptions[1].amount = "9,99"; }))).toBe("invalidEntry: subscriptions 2");
    expect(codeOf(change((f) => { f.subscriptions[0].creditCardId = "gone"; }))).toBe("invalidEntry: subscriptions 1");
    expect(codeOf(change((f) => { f.incomes[0].dayOfMonth = 32; }))).toBe("invalidEntry: incomes 1");
    expect(codeOf(change((f) => { f.incomes[0].amount = -5; }))).toBe("invalidEntry: incomes 1");
    expect(codeOf(change((f) => { f.subscriptions[0].frequency = "fortnightly"; }))).toBe("invalidEntry: subscriptions 1");
    expect(codeOf(change((f) => { f.subscriptions[0].endDate = "2000-01-01"; }))).toBe("invalidEntry: subscriptions 1");
    expect(codeOf(change((f) => { f.cardPurchases[0].purchaseDate = "2026-02-31"; }))).toBe("invalidEntry: cardPurchases 1");
    expect(codeOf(change((f) => { f.cardPurchases[2] = null; }))).toBe("invalidEntry: cardPurchases 3");
    expect(codeOf(change((f) => { f.spendingLimits[0].amount = 0; }))).toBe("invalidEntry: spendingLimits 1");
    expect(codeOf(change((f) => { f.spendingLimits[1].target = "unknown"; }))).toBe("invalidEntry: spendingLimits 2");
    expect(codeOf(change((f) => { f.spendingLimits.push(f.spendingLimits[0]); }))).toBe("invalidEntry: spendingLimits 4");
    expect(codeOf(change((f) => { f.accounts[1].amount = -5; }))).toBe("invalidEntry: accounts 2");
  });
});

describe("buildRestoreRows", () => {
  it("gives new ids and keeps the links to the cards", () => {
    let n = 0;
    const [cards, subs, , purchases] = buildRestoreRows(data, "me", () => `new-${n++}`).map((t) => t.rows as any[]); // oxlint-disable-line typescript/no-explicit-any
    const cardName = (id: string | null) => cards.find((c) => c.id === id)?.name;
    const oldName = (id: string | null) => mockCreditCards.find((c) => c.id === id)?.name;
    expect(subs.map((s) => cardName(s.credit_card_id))).toEqual(mockSubscriptions.map((s) => oldName(s.creditCardId)));
    expect(purchases.map((p) => cardName(p.credit_card_id))).toEqual(mockCardPurchases.map((p) => oldName(p.creditCardId)));
    expect([...cards, ...subs, ...purchases].every((r) => r.id.startsWith("new-") && r.user_id === "me")).toBe(true);
    expect(cards.map((c) => c.created_at)).toEqual(mockCreditCards.map((c) => c.createdAt));
  });
});

describe("restoreBackup", () => {
  const counts = () => Object.values(server.tables).map((rows) => rows.length);
  beforeEach(() => {
    server.tables = { credit_cards: [], subscriptions: [], incomes: [], card_purchases: [], spending_limits: [] };
    server.failInsert = "";
    server.failDelete = false;
  });

  it("saves everything, also when others share their entries", async () => {
    server.tables.incomes.push({ id: "shared", user_id: "other" });
    await restoreBackup(data);
    expect(counts()).toEqual([2, 9, 4, 16, 3]);
  });

  it("changes nothing in an account with entries", async () => {
    server.tables.incomes.push({ id: "mine", user_id: "me" });
    await expect(restoreBackup(data)).rejects.toMatchObject({ code: "notEmpty" });
    expect(counts()).toEqual([0, 0, 1, 0, 0]);
  });

  it("removes everything after a failure, but nothing else", async () => {
    server.tables.incomes.push({ id: "shared", user_id: "other" });
    server.failInsert = "card_purchases";
    await expect(restoreBackup(data)).rejects.toMatchObject({ code: "failed", detail: "lost" });
    expect(counts()).toEqual([0, 0, 1, 0, 0]);
  });

  it("says so if entries are left over", async () => {
    server.failInsert = "incomes";
    server.failDelete = true;
    await expect(restoreBackup(data)).rejects.toMatchObject({ code: "incomplete" });
  });
});
