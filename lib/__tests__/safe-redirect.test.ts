import { describe, expect, it } from "vitest";
import { resolveSameOriginRedirect } from "../safe-redirect";

const origin = "https://app.example";

describe("resolveSameOriginRedirect", () => {
  it("keeps paths on the same origin", () => {
    expect(resolveSameOriginRedirect("/login?a=1#b", origin)).toBe(`${origin}/login?a=1#b`);
    expect(resolveSameOriginRedirect(null, origin)).toBe(`${origin}/`);
  });

  it.each([
    "@evil.example",
    ".evil.example",
    "//evil.example",
    "/\\evil.example",
    "https://evil.example/x",
    "javascript:alert(1)",
    "http://",
  ])("never leaves the origin for %s", (next) => {
    expect(new URL(resolveSameOriginRedirect(next, origin)).origin).toBe(origin);
  });
});
