import { describe, expect, it } from "vitest";
import { mockAccounts, mockCardPurchases, mockCreditCards, mockIncomes, mockSpendingLimits, mockSubscriptions } from "@/data/mock-subscriptions";
import { createBackupJson, getBackupFileName } from "../backup";

describe("createBackupJson", () => {
  it("contains every entry with all its fields", () => {
    const data = {
      subscriptions: mockSubscriptions,
      incomes: mockIncomes,
      creditCards: mockCreditCards,
      cardPurchases: mockCardPurchases,
      spendingLimits: mockSpendingLimits,
  accounts: mockAccounts,
    };
    const parsed = JSON.parse(createBackupJson(data, new Date("2026-12-24T10:00:00Z")));

    expect(parsed).toEqual({
      app: "subscription-calendar",
      version: 1,
      exportedAt: "2026-12-24T10:00:00.000Z",
      ...data,
    });
  });
});

describe("getBackupFileName", () => {
  it("uses the local date", () => {
    expect(getBackupFileName(new Date(2027, 0, 5, 0, 30))).toBe("subscription-calendar-backup-2027-01-05.json");
  });
});
