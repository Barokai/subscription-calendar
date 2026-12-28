import { UserError } from "@/lib/error-text";
import { createClient } from "@/lib/supabase/client";
import { deleteRow, getUser, unwrap } from "@/lib/supabase/rows";

export type ShareRole = "viewer";

export interface SubscriptionShare {
  id: string;
  ownerUserId: string;
  viewerEmail: string;
  role: ShareRole;
  createdAt: string;
  updatedAt: string;
}

export interface ShareInput {
  viewerEmail: string;
}

interface DbRow {
  id: string;
  owner_user_id: string;
  viewer_email: string;
  role: ShareRole;
  created_at: string;
  updated_at: string;
}

function fromDb(row: DbRow): SubscriptionShare {
  return {
    id: row.id,
    ownerUserId: row.owner_user_id,
    viewerEmail: row.viewer_email,
    role: row.role,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export async function getSharesOwnedByMe(): Promise<SubscriptionShare[]> {
  const supabase = createClient();
  const user = await getUser();

  // RLS also returns shares granted to this user, so filter by owner explicitly.
  const data = unwrap(await supabase
    .from("subscription_shares")
    .select("*")
    .eq("owner_user_id", user.id)
    .order("viewer_email"));
  return (data as DbRow[]).map(fromDb);
}

export async function createShare(input: ShareInput): Promise<SubscriptionShare> {
  const viewerEmail = normalizeEmail(input.viewerEmail);
  if (!viewerEmail) {
    throw new UserError("emailRequired");
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(viewerEmail)) {
    throw new UserError("invalidEmail");
  }

  const supabase = createClient();
  const user = await getUser();
  if ((user.email ?? "").toLowerCase() === viewerEmail) {
    throw new UserError("ownEmail");
  }

  const data = unwrap(await supabase
    .from("subscription_shares")
    .insert({
      owner_user_id: user.id,
      viewer_email: viewerEmail,
      role: "viewer",
    })
    .select()
    .single());
  return fromDb(data as DbRow);
}

export async function deleteShare(id: string): Promise<void> {
  await deleteRow("subscription_shares", id);
}
