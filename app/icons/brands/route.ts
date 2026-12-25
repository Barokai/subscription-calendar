import { NextResponse } from "next/server";
import { findBrandIcons } from "@/lib/brand-icons";

// Below /icons/, which the proxy leaves open: demo mode needs brand icons too, and they are public.
// POST, so that the names of subscriptions do not end up in the address and in server logs.
export async function POST(request: Request) {
  const icons = findBrandIcons(await request.json().catch(() => null));
  return icons ? NextResponse.json(icons) : NextResponse.json({ error: "Invalid keys" }, { status: 400 });
}
