import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // With the cookies of the session, which may have been refreshed or removed
  const redirectTo = (pathname: string) => {
    const url = request.nextUrl.clone();
    url.pathname = pathname;
    const response = NextResponse.redirect(url);
    supabaseResponse.cookies.getAll().forEach((cookie) => response.cookies.set(cookie));
    return response;
  };

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;
  const isPublicPath =
    pathname.startsWith("/login") ||
    pathname.startsWith("/unauthorized") ||
    pathname.startsWith("/auth/");

  // Allow unauthenticated access when demo mode is explicitly requested
  const isDemoMode = request.nextUrl.searchParams.get("demo") === "true";

  if (!user && !isPublicPath && !isDemoMode) {
    return redirectTo("/login");
  }

  // Email allowlist check — default-deny when ALLOWED_EMAILS is not configured
  if (user && !isPublicPath) {
    const allowedEmails = (process.env.ALLOWED_EMAILS ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);

    // If allowlist is empty (env var unset), deny all logins to prevent open access
    if (
      allowedEmails.length === 0 ||
      !allowedEmails.includes(user.email?.toLowerCase() ?? "")
    ) {
      await supabase.auth.signOut();
      return redirectTo("/unauthorized");
    }
  }

  return supabaseResponse;
}
