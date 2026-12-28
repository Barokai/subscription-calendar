import { isDayOfMonth } from "@/lib/entry-checks";
import { UserError } from "@/lib/error-text";
import { createClient } from "@/lib/supabase/client";
import { deleteRow, getRows, getUser, unwrap } from "@/lib/supabase/rows";

export interface CreditCard {
  id: string;
  userId: string;
  name: string;
  statementDay: number;
  dueDay: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreditCardInput {
  name: string;
  statementDay: number;
  dueDay: number;
}

interface DbRow {
  id: string;
  user_id: string;
  name: string;
  statement_day: number;
  due_day: number;
  created_at: string;
  updated_at: string;
}

function fromDb(row: DbRow): CreditCard {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    statementDay: row.statement_day,
    dueDay: row.due_day,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toDb(input: CreditCardInput): Omit<DbRow, "id" | "user_id" | "created_at" | "updated_at"> {
  return {
    name: input.name.trim(),
    statement_day: input.statementDay,
    due_day: input.dueDay,
  };
}

function validateInput({ name, statementDay, dueDay }: Partial<CreditCardInput>): void {
  if (name !== undefined && !name.trim()) {
    throw new UserError("nameRequired");
  }
  if ([statementDay, dueDay].some((day) => day !== undefined && !isDayOfMonth(day))) {
    throw new UserError("invalidDay");
  }
}

export async function getCreditCards(): Promise<CreditCard[]> {
  return (await getRows<DbRow>("credit_cards", "name")).map(fromDb);
}

export async function createCreditCard(input: CreditCardInput): Promise<CreditCard> {
  validateInput(input);
  const supabase = createClient();
  const user = await getUser();

  const data = unwrap(await supabase
    .from("credit_cards")
    .insert({ ...toDb(input), user_id: user.id })
    .select()
    .single());
  return fromDb(data as DbRow);
}

export async function updateCreditCard(id: string, input: Partial<CreditCardInput>): Promise<CreditCard> {
  validateInput(input);
  const updates: Partial<ReturnType<typeof toDb>> = {};
  if (input.name !== undefined) { updates.name = input.name.trim(); }
  if (input.statementDay !== undefined) { updates.statement_day = input.statementDay; }
  if (input.dueDay !== undefined) { updates.due_day = input.dueDay; }

  const supabase = createClient();
  const data = unwrap(await supabase
    .from("credit_cards")
    .update(updates)
    .eq("id", id)
    .select()
    .single());
  return fromDb(data as DbRow);
}

export async function deleteCreditCard(id: string): Promise<void> {
  const supabase = createClient();
  const linked = unwrap(await supabase
    .from("subscriptions")
    .select("id", { count: "exact" })
    .eq("credit_card_id", id)
    .limit(1));
  if (linked && linked.length > 0) {
    throw new UserError("cardInUse");
  }

  await deleteRow("credit_cards", id);
}
