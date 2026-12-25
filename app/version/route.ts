import { APP_VERSION } from "@/lib/app-update";

export const dynamic = "force-static";

/** An open page asks for it to find out about a new version (components/UpdateNotice.tsx). */
export function GET() {
  return Response.json({ version: APP_VERSION });
}
