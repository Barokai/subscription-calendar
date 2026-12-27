import type { Account } from "@/lib/accounts";
import type { CardPurchase } from "@/lib/card-purchases";
import type { CreditCard } from "@/lib/credit-cards";
import type { Income } from "@/lib/incomes";
import type { SpendingLimit } from "@/lib/spending-limits";
import type { Subscription } from "@/lib/subscriptions";

export interface BackupData {
  subscriptions: Subscription[];
  incomes: Income[];
  creditCards: CreditCard[];
  cardPurchases: CardPurchase[];
  spendingLimits: SpendingLimit[];
  /** From this browser, not from the database */
  accounts: Account[];
}

export const BACKUP_VERSION = 1;

/** Complete entries including ids, so that links between subscriptions and cards survive. */
export function createBackupJson(data: BackupData, exportedAt: Date): string {
  const { subscriptions, incomes, creditCards, cardPurchases, spendingLimits, accounts } = data;
  return JSON.stringify(
    {
      app: "subscription-calendar",
      version: BACKUP_VERSION,
      exportedAt: exportedAt.toISOString(),
      subscriptions,
      incomes,
      creditCards,
      cardPurchases,
      spendingLimits,
      accounts,
    },
    null,
    2
  );
}

export function getBackupFileName(exportedAt: Date): string {
  const day = [exportedAt.getFullYear(), exportedAt.getMonth() + 1, exportedAt.getDate()]
    .map((part) => String(part).padStart(2, "0"))
    .join("-");
  return `subscription-calendar-backup-${day}.json`;
}

export function downloadBackup(data: BackupData): void {
  const now = new Date();
  const url = URL.createObjectURL(new Blob([createBackupJson(data, now)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = getBackupFileName(now);
  link.click();
  URL.revokeObjectURL(url);
}
