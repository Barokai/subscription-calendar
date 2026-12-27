import { isValidAccount } from "@/lib/accounts";
import { BACKUP_VERSION, type BackupData } from "@/lib/backup";
import { isSameTarget, isValidLimitAmount, isValidLimitTarget, type LimitTarget } from "@/lib/spending-limits";
import { createClient } from "@/lib/supabase/client";

export type RestoreErrorCode =
  | "unreadable"
  | "newerVersion"
  | "invalidEntry"
  | "notEmpty"
  /** Nothing was kept */
  | "failed"
  /** Some entries were saved and could not be removed again */
  | "incomplete";

export class RestoreError extends Error {
  constructor(readonly code: RestoreErrorCode, readonly detail = "") {
    super(detail ? `${code}: ${detail}` : code);
  }
}

export interface ParsedBackup {
  exportedAt: string;
  data: BackupData;
}

/** Not in backups from before these entries existed */
const ADDED_LATER: (keyof BackupData)[] = ["cardPurchases", "spendingLimits", "accounts"];

type Entry = Record<string, unknown>;

const isText = (value: unknown) => typeof value === "string" && value.trim() !== "";
const isTextOrNull = (value: unknown) => value === null || typeof value === "string";
const isNumber = (value: unknown) => typeof value === "number" && Number.isFinite(value);
const isDay = (value: unknown) => Number.isInteger(value) && Number(value) >= 1 && Number(value) <= 31;
const isDate = (value: unknown) =>
  typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
const isTimestamp = (value: unknown) => typeof value === "string" && !Number.isNaN(Date.parse(value));

const isScheduled = (e: Entry) =>
  isText(e.name) && isNumber(e.amount) && isText(e.currency) && isText(e.frequency) && isDay(e.dayOfMonth) &&
  isDate(e.startDate) && (e.endDate === null || isDate(e.endDate));

/** Read a backup file completely before anything is saved. */
export function parseBackup(text: string): ParsedBackup {
  let file: Entry;
  try {
    file = JSON.parse(text);
  } catch {
    throw new RestoreError("unreadable");
  }
  if (file?.app !== "subscription-calendar" || !isNumber(file.version) || !isTimestamp(file.exportedAt)) {
    throw new RestoreError("unreadable");
  }
  if (Number(file.version) > BACKUP_VERSION) {
    throw new RestoreError("newerVersion");
  }

  const readList = (key: keyof BackupData, isValid: (entry: Entry) => boolean): Entry[] => {
    const list = ADDED_LATER.includes(key) ? file[key] ?? [] : file[key];
    if (!Array.isArray(list)) {
      throw new RestoreError("unreadable");
    }
    list.forEach((entry, i) => {
      if (!entry || typeof entry !== "object" || !isText(entry.id) || !isValid(entry)) {
        throw new RestoreError("invalidEntry", `${key} ${i + 1}`);
      }
    });
    return list;
  };
  /** Entries from the database */
  const readRows = (key: keyof BackupData, isValid: (entry: Entry) => boolean) =>
    readList(key, (entry) => isTimestamp(entry.createdAt) && isValid(entry));

  const creditCards = readRows("creditCards", (e) => isText(e.name) && isDay(e.statementDay) && isDay(e.dueDay));
  const cardIds = new Set(creditCards.map((card) => card.id));
  const limitTargets: LimitTarget[] = [];
  const data = {
    creditCards,
    subscriptions: readRows(
      "subscriptions",
      (e) =>
        isScheduled(e) && isTextOrNull(e.color) && isTextOrNull(e.category) &&
        (e.paymentMethod === "credit_card" ? cardIds.has(e.creditCardId) : e.paymentMethod === "bank")
    ),
    incomes: readRows("incomes", isScheduled),
    cardPurchases: readRows(
      "cardPurchases",
      (e) =>
        (e.creditCardId === null || cardIds.has(e.creditCardId)) && isDate(e.purchaseDate) && isText(e.description) &&
        isNumber(e.amount) && e.amount !== 0 && isText(e.currency) &&
        // Missing in backups from before categories existed
        (e.category === undefined || isTextOrNull(e.category))
    ),
    spendingLimits: readRows("spendingLimits", (e) => {
      const target = e as unknown as LimitTarget;
      const isFirst = isText(e.target) && !limitTargets.some((other) => isSameTarget(other, target));
      limitTargets.push(target);
      // The database accepts one limit per category or shop
      return isFirst && isValidLimitTarget(target) && typeof e.amount === "number" && isValidLimitAmount(e.amount);
    }),
    accounts: readList("accounts", isValidAccount),
  } as unknown as BackupData;
  return { exportedAt: String(file.exportedAt), data };
}

/**
 * Database rows of a backup, in the order in which they must be saved.
 * They get new ids, because the old ones may still exist in the account the backup comes from.
 * The creation date is kept: it decides the color of a card.
 */
export function buildRestoreRows(data: BackupData, userId: string, createId: () => string) {
  const cardIds = new Map(data.creditCards.map((card) => [card.id, createId()]));
  const base = (entry: { createdAt: string }) => ({ id: createId(), user_id: userId, created_at: entry.createdAt });
  return [
    {
      table: "credit_cards",
      rows: data.creditCards.map((card) => ({
        ...base(card),
        id: cardIds.get(card.id)!,
        name: card.name,
        statement_day: card.statementDay,
        due_day: card.dueDay,
      })),
    },
    {
      table: "subscriptions",
      rows: data.subscriptions.map((sub) => ({
        ...base(sub),
        name: sub.name,
        amount: sub.amount,
        currency: sub.currency,
        frequency: sub.frequency,
        payment_method: sub.paymentMethod,
        credit_card_id: sub.paymentMethod === "credit_card" ? cardIds.get(sub.creditCardId!)! : null,
        day_of_month: sub.dayOfMonth,
        color: sub.color,
        category: sub.category,
        start_date: sub.startDate,
        end_date: sub.endDate,
      })),
    },
    {
      table: "incomes",
      rows: data.incomes.map((income) => ({
        ...base(income),
        name: income.name,
        amount: income.amount,
        currency: income.currency,
        frequency: income.frequency,
        day_of_month: income.dayOfMonth,
        start_date: income.startDate,
        end_date: income.endDate,
      })),
    },
    {
      table: "card_purchases",
      rows: data.cardPurchases.map((purchase) => ({
        ...base(purchase),
        credit_card_id: purchase.creditCardId === null ? null : cardIds.get(purchase.creditCardId)!,
        purchase_date: purchase.purchaseDate,
        description: purchase.description,
        amount: purchase.amount,
        currency: purchase.currency,
        ...(purchase.category && { category: purchase.category }),
      })),
    },
    {
      table: "spending_limits",
      rows: data.spendingLimits.map((limit) => ({
        ...base(limit),
        kind: limit.kind,
        target: limit.target,
        amount: limit.amount,
      })),
    },
  ];
}

function chunk<T>(items: T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));
}

/**
 * Save a backup into an empty account. If a step fails, everything saved so far is removed again.
 * `data.accounts` is left to the caller: it belongs in the browser.
 */
export async function restoreBackup(data: BackupData): Promise<void> {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    throw new RestoreError("failed", "Not authenticated.");
  }

  const tables = buildRestoreRows(data, user.id, () => crypto.randomUUID());

  // Ask the database: another tab or device may have added entries since this page was loaded
  for (const { table } of tables) {
    const { data: existing, error } = await supabase.from(table).select("id").eq("user_id", user.id).limit(1);
    if (error) {
      throw new RestoreError("failed", error.message);
    }
    if (existing.length > 0) {
      throw new RestoreError("notEmpty");
    }
  }

  for (const { table, rows } of tables) {
    for (const part of chunk<object>(rows, 500)) {
      const { error } = await supabase.from(table).insert(part);
      if (error) {
        const removed = await removeRows(tables);
        throw new RestoreError(removed ? "failed" : "incomplete", error.message);
      }
    }
  }
}

/** Remove the rows of a failed restore by id, also those whose request failed: it may have arrived. */
async function removeRows(tables: ReturnType<typeof buildRestoreRows>): Promise<boolean> {
  const supabase = createClient();
  let removed = true;
  // Cards last: subscriptions refer to them
  for (const { table, rows } of [...tables].reverse()) {
    // The ids are part of the URL, which must not get too long
    for (const part of chunk<{ id: string }>(rows, 100)) {
      const { error } = await supabase.from(table).delete().in("id", part.map((row) => row.id));
      removed &&= !error;
    }
  }
  return removed;
}
