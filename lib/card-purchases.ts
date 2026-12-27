import { UserError } from "@/lib/error-text";
import { createClient } from "@/lib/supabase/client";

/** A single payment from a card or bank statement. Recurring payments are subscriptions instead. */
export interface CardPurchase {
  id: string;
  userId: string;
  /** Null: paid directly from the bank account */
  creditCardId: string | null;
  /** Day of the payment (YYYY-MM-DD) */
  purchaseDate: string;
  description: string;
  /** Negative for refunds */
  amount: number;
  currency: string;
  /** Key of a category, or null: guessed from the description, see lib/purchase-categories.ts */
  category: string | null;
  createdAt: string;
  updatedAt: string;
}

export type CardPurchaseInput = Pick<
  CardPurchase,
  "creditCardId" | "purchaseDate" | "description" | "amount" | "currency"
> & { category?: string | null };

interface DbRow {
  id: string;
  user_id: string;
  credit_card_id: string | null;
  purchase_date: string;
  description: string;
  amount: number;
  currency: string;
  /** Missing until the database has the column */
  category?: string | null;
  created_at: string;
  updated_at: string;
}

function fromDb(row: DbRow): CardPurchase {
  return {
    id: row.id,
    userId: row.user_id,
    creditCardId: row.credit_card_id,
    purchaseDate: row.purchase_date,
    description: row.description,
    amount: Number(row.amount),
    currency: row.currency,
    category: row.category ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toDb(input: CardPurchaseInput): Omit<DbRow, "id" | "user_id" | "created_at" | "updated_at"> {
  return {
    credit_card_id: input.creditCardId,
    purchase_date: input.purchaseDate,
    description: input.description.trim(),
    amount: input.amount,
    currency: input.currency,
    ...(input.category && { category: input.category }),
  };
}

function validateInput(input: CardPurchaseInput): void {
  if (input.creditCardId === "") {
    throw new UserError("Credit card is required.");
  }
  if (!input.description.trim()) {
    throw new UserError("Description is required.");
  }
  if (!Number.isFinite(input.amount) || input.amount === 0) {
    throw new UserError("Amount must not be zero.");
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.purchaseDate)) {
    throw new UserError("Purchase date is invalid.");
  }
}

/** Supabase returns at most 1000 rows per request, without an error. */
const PAGE_SIZE = 1000;

export async function getCardPurchases(): Promise<CardPurchase[]> {
  const supabase = createClient();
  const rows: DbRow[] = [];
  for (;;) {
    const { data, error } = await supabase
      .from("card_purchases")
      .select("*")
      .order("purchase_date")
      .order("id")
      .range(rows.length, rows.length + PAGE_SIZE - 1);

    if (error) {
      throw new Error(error.message);
    }
    rows.push(...(data as DbRow[]));
    if (data.length < PAGE_SIZE) {
      return rows.map(fromDb);
    }
  }
}

/** Saves all purchases or, if one is rejected, none. */
export async function createCardPurchases(inputs: CardPurchaseInput[]): Promise<void> {
  inputs.forEach(validateInput);
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    throw new UserError("Not authenticated. Please sign in before importing card purchases.");
  }

  const { error } = await supabase
    .from("card_purchases")
    .insert(inputs.map((input) => ({ ...toDb(input), user_id: user.id })));

  if (error) {
    throw new Error(error.message);
  }
}

export async function updatePurchaseCategory(ids: string[], category: string): Promise<void> {
  const supabase = createClient();
  // The ids are part of the URL, which must not get too long
  for (let start = 0; start < ids.length; start += 100) {
    const { error } = await supabase
      .from("card_purchases")
      .update({ category })
      .in("id", ids.slice(start, start + 100));
    if (error) {
      throw new Error(error.message);
    }
  }
}

export async function deleteCardPurchase(id: string): Promise<void> {
  const { error } = await createClient().from("card_purchases").delete().eq("id", id);
  if (error) {
    throw new Error(error.message);
  }
}

/** Null: those paid from the bank account */
export async function deletePurchasesOfCard(creditCardId: string | null): Promise<void> {
  const request = createClient().from("card_purchases").delete();
  const { error } = await (creditCardId === null
    ? request.is("credit_card_id", null)
    : request.eq("credit_card_id", creditCardId));
  if (error) {
    throw new Error(error.message);
  }
}
