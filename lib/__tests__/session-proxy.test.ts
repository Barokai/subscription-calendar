import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { updateSession } from "../supabase/middleware";

type Cookie = { name: string; value: string; options: Record<string, unknown> };
const auth = vi.hoisted(() => ({ email: null as string | null, refreshed: [] as Cookie[] }));

// Like the real client: a refreshed session and signing out both arrive as cookies to set
vi.mock("@supabase/ssr", () => ({
  createServerClient: (_url: string, _key: string, { cookies }: { cookies: { setAll: (list: Cookie[]) => void } }) => ({
    auth: {
      getUser: async () => {
        if (auth.refreshed.length > 0) { cookies.setAll(auth.refreshed); }
        return { data: { user: auth.email === null ? null : { email: auth.email } } };
      },
      signOut: async () => cookies.setAll([{ name: "session", value: "", options: { maxAge: 0, path: "/" } }]),
    },
  }),
}));

const open = (path: string) => updateSession(new NextRequest(`https://cal.example${path}`, { headers: { cookie: "session=abc" } }));
const getTarget = (response: Response) => new URL(response.headers.get("location") ?? "https://none/-").pathname;

beforeEach(() => {
  Object.assign(auth, { email: null, refreshed: [] });
  vi.stubEnv("ALLOWED_EMAILS", "me@example.com, Other@example.com");
});
afterEach(() => vi.unstubAllEnvs());

describe("updateSession", () => {
  it("removes the session cookies of someone who is not allowed", async () => {
    auth.email = "stranger@example.com";
    const response = await open("/");
    expect(getTarget(response)).toBe("/unauthorized");
    expect(response.cookies.get("session")).toMatchObject({ value: "", maxAge: 0, path: "/" });
  });

  it("allows nobody without a list", async () => {
    vi.stubEnv("ALLOWED_EMAILS", "");
    auth.email = "me@example.com";
    expect(getTarget(await open("/"))).toBe("/unauthorized");
  });

  it("lets the people on the list in, and passes a refreshed session on", async () => {
    auth.email = "other@example.com";
    auth.refreshed = [{ name: "session", value: "new", options: { path: "/" } }];
    const response = await open("/");
    expect(response.headers.get("location")).toBeNull();
    expect(response.cookies.get("session")?.value).toBe("new");
  });

  it("sends visitors to the login, and drops an expired session", async () => {
    auth.refreshed = [{ name: "session", value: "", options: { maxAge: 0, path: "/" } }];
    const response = await open("/");
    expect(getTarget(response)).toBe("/login");
    expect(response.cookies.get("session")?.value).toBe("");
  });

  it.each(["/login", "/unauthorized", "/auth/callback", "/?demo=true"])("opens %s without a login", async (path) => {
    expect((await open(path)).headers.get("location")).toBeNull();
  });
});
