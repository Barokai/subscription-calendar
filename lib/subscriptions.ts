import { checkEntry } from "@/lib/entry-checks";
import { UserError } from "@/lib/error-text";
import type { Frequency } from "@/lib/frequencies";
import { createClient } from "@/lib/supabase/client";

export type PaymentMethod = "bank" | "credit_card";

// UI-facing type (camelCase — matches existing component expectations)
export interface Subscription {
  id: string;
  userId: string;
  name: string;
  amount: number;
  currency: string;
  frequency: Frequency;
  paymentMethod: PaymentMethod;
  creditCardId: string | null;
  dayOfMonth: number;
  color: string | null;
  category: string | null;
  startDate: string;   // ISO YYYY-MM-DD
  endDate: string | null;
  createdAt: string;
  updatedAt: string;
}

// What we send to Supabase (snake_case, no server-managed fields)
export interface SubscriptionInput {
  name: string;
  amount: number;
  currency: string;
  frequency: Frequency;
  paymentMethod?: PaymentMethod;
  creditCardId?: string | null;
  dayOfMonth: number;
  color?: string | null;
  category?: string | null;
  startDate: string;
  endDate?: string | null;
}

// Raw DB row shape (snake_case from Supabase)
interface DbRow {
  id: string;
  user_id: string;
  name: string;
  amount: number;
  currency: string;
  frequency: Frequency;
  payment_method: PaymentMethod;
  credit_card_id: string | null;
  day_of_month: number;
  color: string | null;
  category: string | null;
  start_date: string;
  end_date: string | null;
  created_at: string;
  updated_at: string;
}

function fromDb(row: DbRow): Subscription {
  const paymentMethod = row.payment_method === "credit_card" ? "credit_card" : "bank";
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    amount: parseFloat(String(row.amount)), // PostgREST may return numeric as string
    currency: row.currency,
    frequency: row.frequency,
    paymentMethod,
    creditCardId: paymentMethod === "credit_card" ? row.credit_card_id : null,
    dayOfMonth: row.day_of_month,
    color: row.color,
    category: row.category,
    startDate: row.start_date,
    endDate: row.end_date,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toDb(input: SubscriptionInput): Omit<DbRow, "id" | "user_id" | "created_at" | "updated_at"> {
  const paymentMethod = input.paymentMethod ?? "bank";
  return {
    name: input.name,
    amount: input.amount,
    currency: input.currency,
    frequency: input.frequency,
    payment_method: paymentMethod,
    credit_card_id: paymentMethod === "credit_card" ? input.creditCardId ?? null : null,
    day_of_month: input.dayOfMonth,
    color: input.color ?? null,
    category: input.category ?? null,
    start_date: input.startDate,
    end_date: input.endDate ?? null,
  };
}

type Payment = Pick<Subscription, "paymentMethod" | "creditCardId">;

/** How an entry is paid after saving `input`. Only entries paid by card have a card. */
function getPayment(input: Partial<SubscriptionInput>, current: Payment = { paymentMethod: "bank", creditCardId: null }): Payment {
  const paymentMethod = input.paymentMethod ?? current.paymentMethod;
  const keptCard = paymentMethod === "credit_card" ? current.creditCardId : null;
  const creditCardId = input.creditCardId !== undefined ? input.creditCardId : keptCard;
  if (paymentMethod === "credit_card" && !creditCardId) {
    throw new UserError("cardRequired");
  }
  if (paymentMethod === "bank" && creditCardId) {
    throw new UserError("cardNotAllowed");
  }
  return { paymentMethod, creditCardId };
}

/** The entry after saving `input`, without a database. Missing fields stay as they are. */
export function applyInput(current: Subscription, input: Partial<SubscriptionInput>): Subscription {
  const given = Object.fromEntries(Object.entries(input).filter(([, value]) => value !== undefined));
  return { ...current, ...given, ...getPayment(input, current), updatedAt: new Date().toISOString() };
}

/** A new entry for the demo mode. */
export function buildDemoSubscription(input: SubscriptionInput): Subscription {
  const now = new Date().toISOString();
  return {
    ...input,
    ...getPayment(input),
    id: crypto.randomUUID(),
    userId: "demo",
    color: input.color ?? null,
    category: input.category ?? null,
    endDate: input.endDate ?? null,
    createdAt: now,
    updatedAt: now,
  };
}

async function assertCreditCardOwnedByUser(
  creditCardId: string | null,
  userId: string
): Promise<void> {
  if (!creditCardId) {
    return;
  }

  const supabase = createClient();
  const { data, error } = await supabase
    .from("credit_cards")
    .select("id")
    .eq("id", creditCardId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }
  if (!data) {
    throw new UserError("cardNotFound");
  }
}

export async function getSubscriptions(): Promise<Subscription[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("subscriptions")
    .select("*")
    .order("name");

  if (error) { throw new Error(error.message); }
  return (data as DbRow[]).map(fromDb);
}

export async function createSubscription(input: SubscriptionInput): Promise<Subscription> {
  checkEntry(input);
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    throw new UserError("notSignedIn");
  }

  const payment = getPayment(input);
  await assertCreditCardOwnedByUser(payment.creditCardId, user.id);

  const { data, error } = await supabase
    .from("subscriptions")
    .insert({ ...toDb({ ...input, ...payment }), user_id: user.id })
    .select()
    .single();

  if (error) { throw new Error(error.message); }
  return fromDb(data as DbRow);
}

export async function updateSubscription(id: string, input: Partial<SubscriptionInput>): Promise<Subscription> {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    throw new UserError("notSignedIn");
  }

  const { data: existingData, error: existingError } = await supabase
    .from("subscriptions")
    .select("*")
    .eq("id", id)
    .eq("user_id", user.id)
    .single();

  if (existingError) {
    throw new Error(existingError.message);
  }

  const existing = fromDb(existingData as DbRow);
  checkEntry({ startDate: existing.startDate, endDate: existing.endDate, ...input });
  const payment = getPayment(input, existing);
  await assertCreditCardOwnedByUser(payment.creditCardId, user.id);

  const updates: Partial<ReturnType<typeof toDb>> = {};
  if (input.name !== undefined) { updates.name = input.name; }
  if (input.amount !== undefined) { updates.amount = input.amount; }
  if (input.currency !== undefined) { updates.currency = input.currency; }
  if (input.frequency !== undefined) { updates.frequency = input.frequency; }
  if (input.creditCardId !== undefined || input.paymentMethod !== undefined) {
    updates.payment_method = payment.paymentMethod;
    updates.credit_card_id = payment.creditCardId;
  }
  if (input.dayOfMonth !== undefined) { updates.day_of_month = input.dayOfMonth; }
  if (input.color !== undefined) { updates.color = input.color ?? null; }
  if (input.category !== undefined) { updates.category = input.category ?? null; }
  if (input.startDate !== undefined) { updates.start_date = input.startDate; }
  if (input.endDate !== undefined) { updates.end_date = input.endDate ?? null; }

  const { data, error } = await supabase
    .from("subscriptions")
    .update(updates)
    .eq("id", id)
    .select()
    .single();

  if (error) { throw new Error(error.message); }
  return fromDb(data as DbRow);
}

export async function deleteSubscription(id: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase
    .from("subscriptions")
    .delete()
    .eq("id", id);

  if (error) { throw new Error(error.message); }
}
