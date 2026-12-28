import type { User } from "@supabase/supabase-js";
import { UserError } from "@/lib/error-text";
import { createClient } from "@/lib/supabase/client";

/** The data of an answer; a refused request is an error. */
export function unwrap<T>({ data, error }: { data: T; error: { message: string } | null }): T {
  if (error) {
    throw new Error(error.message);
  }
  return data;
}

/** The signed-in user, who owns all new rows. */
export async function getUser(): Promise<User> {
  const { data: { user } } = await createClient().auth.getUser();
  if (!user) {
    throw new UserError("notSignedIn");
  }
  return user;
}

/** All rows the user may see, in order. The database returns at most 1000. */
export async function getRows<Row>(table: string, orderBy: string): Promise<Row[]> {
  return unwrap(await createClient().from(table).select("*").order(orderBy)) as Row[];
}

export async function deleteRow(table: string, id: string): Promise<void> {
  unwrap(await createClient().from(table).delete().eq("id", id));
}
