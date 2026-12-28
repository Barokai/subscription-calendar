import { UserError } from "@/lib/error-text";
import type { CardPurchase } from "@/lib/card-purchases";
import { toIsoDate } from "@/lib/frequency-utils";
import { getPurchasesOfMonth } from "@/lib/month-totals";
import { getMerchant, getMerchantKey, getPurchaseCategory, PURCHASE_CATEGORIES } from "@/lib/purchase-categories";
import { createClient } from "@/lib/supabase/client";

export type LimitKind = "category" | "shop";

/** What a limit applies to: a purchase category, or a shop as named by getMerchant() */
export interface LimitTarget {
  kind: LimitKind;
  target: string;
}

export interface SpendingLimitInput extends LimitTarget {
  /** Per month, in euros */
  amount: number;
}

export interface SpendingLimit extends SpendingLimitInput {
  id: string;
  userId: string;
  createdAt: string;
  updatedAt: string;
}

export const MAX_LIMIT = 99_999_999.99;

export const isValidLimitAmount = (amount: number): boolean =>
  Number.isFinite(amount) && amount >= 0.01 && amount <= MAX_LIMIT;

export const isValidLimitTarget = ({ kind, target }: LimitTarget): boolean =>
  kind === "category" ? PURCHASE_CATEGORIES.some((category) => category === target) : kind === "shop" && target.trim() !== "";

export const isSameTarget = (a: LimitTarget, b: LimitTarget): boolean =>
  a.kind === b.kind && a.target.toLowerCase() === b.target.toLowerCase();

function matches({ kind, target }: LimitTarget, purchase: CardPurchase): boolean {
  return kind === "category"
    ? getPurchaseCategory(purchase) === target
    : getMerchantKey(purchase.description) === target.toLowerCase();
}

const getSpent = (purchases: CardPurchase[], target: LimitTarget): number => {
  const sum = purchases.reduce((total, purchase) => (matches(target, purchase) ? total + purchase.amount : total), 0);
  // Without cents lost by adding, so that a limit used up exactly is not exceeded
  return Math.round(sum * 100) / 100;
};

export interface LimitProgress {
  limit: SpendingLimit;
  /** Refunds are subtracted, so it can be negative */
  spent: number;
  /** Negative if the limit is exceeded */
  left: number;
  /** 1 is the whole limit; never negative */
  share: number;
}

/** `purchases` are those of one month, in euros. The limit closest to being used up, or most exceeded, comes first. */
export function getLimitProgress(limits: SpendingLimit[], purchases: CardPurchase[]): LimitProgress[] {
  return limits
    .map((limit) => {
      const spent = getSpent(purchases, limit);
      const left = Math.round((limit.amount - spent) * 100) / 100;
      return { limit, spent, left, share: Math.max(0, spent / limit.amount) };
    })
    .sort((a, b) => b.share - a.share);
}

/**
 * Average per month, as a help for choosing a limit: of up to twelve complete months before `today`,
 * but not from before the first purchase. Null without a complete month.
 */
export function getAverageSpending(purchases: CardPurchase[], target: LimitTarget, today: Date): number | null {
  const first = purchases.reduce<string | null>(
    (min, { purchaseDate }) => (min === null || purchaseDate < min ? purchaseDate : min),
    null
  );
  if (first === null) {
    return null;
  }
  let total = 0;
  let months = 0;
  for (let back = 1; back <= 12; back++) {
    const month = new Date(today.getFullYear(), today.getMonth() - back, 1);
    if (toIsoDate(month.getFullYear(), month.getMonth(), 1).slice(0, 7) < first.slice(0, 7)) {
      break;
    }
    total += getSpent(getPurchasesOfMonth(purchases, month.getMonth(), month.getFullYear()), target);
    months++;
  }
  return months === 0 ? null : total / months;
}

export interface ImportedUntil {
  /** Null is the bank account */
  creditCardId: string | null;
  /** Day of the newest purchase */
  date: string;
}

/**
 * Cards and the bank account whose purchases do not reach the end of the month, so that some may be missing.
 * Banks also list bookings of the next days; those after `today` do not count as imported until then.
 * Months are 0-based.
 */
export function getIncompleteSources(purchases: CardPurchase[], month: number, year: number, today: string): ImportedUntil[] {
  const newest = new Map<string | null, string>();
  purchases.forEach(({ creditCardId, purchaseDate }) => {
    if (purchaseDate <= today && purchaseDate > (newest.get(creditCardId) ?? "")) {
      newest.set(creditCardId, purchaseDate);
    }
  });
  const lastDay = toIsoDate(year, month, new Date(year, month + 1, 0).getDate());
  return [...newest]
    // Statements end during a month: a later purchase shows that the month is complete
    .filter(([, date]) => date < lastDay)
    .map(([creditCardId, date]) => ({ creditCardId, date }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** Shops to choose from, those with the most purchases first */
export function getLimitShops(purchases: CardPurchase[], count = 50): string[] {
  const shops = new Map<string, { name: string; count: number }>();
  purchases.filter(({ amount }) => amount > 0).forEach(({ description }) => {
    const key = getMerchantKey(description);
    const shop = shops.get(key) ?? { name: getMerchant(description), count: 0 };
    shops.set(key, { ...shop, count: shop.count + 1 });
  });
  return [...shops.values()].sort((a, b) => b.count - a.count).slice(0, count).map(({ name }) => name);
}

interface DbRow {
  id: string;
  user_id: string;
  kind: LimitKind;
  target: string;
  amount: number;
  created_at: string;
  updated_at: string;
}

function fromDb(row: DbRow): SpendingLimit {
  return {
    id: row.id,
    userId: row.user_id,
    kind: row.kind,
    target: row.target,
    amount: Number(row.amount),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function validateAmount(amount: number): void {
  if (!isValidLimitAmount(amount)) {
    throw new UserError("The limit must be a positive amount.");
  }
}

export async function getSpendingLimits(): Promise<SpendingLimit[]> {
  const { data, error } = await createClient().from("spending_limits").select("*").order("created_at");
  if (error) {
    throw new Error(error.message);
  }
  return (data as DbRow[]).map(fromDb);
}

export async function createSpendingLimit(input: SpendingLimitInput): Promise<SpendingLimit> {
  validateAmount(input.amount);
  if (!isValidLimitTarget(input)) {
    throw new UserError("Choose a category or a shop.");
  }
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    throw new UserError("Not authenticated. Please sign in before adding limits.");
  }
  const { kind, target, amount } = input;
  const { data, error } = await supabase
    .from("spending_limits")
    .insert({ kind, target: target.trim(), amount, user_id: user.id })
    .select()
    .single();
  if (error) {
    throw new Error(error.message);
  }
  return fromDb(data as DbRow);
}

export async function updateSpendingLimit(id: string, amount: number): Promise<SpendingLimit> {
  validateAmount(amount);
  const { data, error } = await createClient()
    .from("spending_limits")
    .update({ amount })
    .eq("id", id)
    .select()
    .single();
  if (error) {
    throw new Error(error.message);
  }
  return fromDb(data as DbRow);
}

export async function deleteSpendingLimit(id: string): Promise<void> {
  const { error } = await createClient().from("spending_limits").delete().eq("id", id);
  if (error) {
    throw new Error(error.message);
  }
}
