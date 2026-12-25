import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function proxy(request: NextRequest) {
  return await updateSession(request);
}

// Everything the browser needs to install the app or show the offline page must load without a login,
// and so do the version and the changelog, which the login page shows too.
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.svg|og-image.svg|icons/|manifest.webmanifest$|sw.js$|offline$|version$|changelog$).*)",
  ],
};
