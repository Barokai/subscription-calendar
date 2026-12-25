import { createBrowserClient } from "@supabase/ssr";
import { createRetryFetch } from "./retry-fetch";

const retryFetch = createRetryFetch();

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { global: { fetch: retryFetch } }
  );
}
