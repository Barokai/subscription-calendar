import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { de } from "@/locales/de";
import { en } from "@/locales/en";
import { getErrorText, UserError } from "../error-text";

describe("getErrorText", () => {
  it("hides server messages outside of development", () => {
    expect(getErrorText(new Error('relation "secret" does not exist'), en, "Failed", false)).toBe("Failed");
    expect(getErrorText("text", en, "Failed", false)).toBe("Failed");
  });

  it("shows errors made for the user in their language", () => {
    expect(getErrorText(new UserError("invalidDay"), en, "Failed", false)).toBe(en.userErrors.invalidDay);
    expect(getErrorText(new UserError("invalidDay"), de, "Failed", false)).toBe(de.userErrors.invalidDay);
  });

  it("shows them in development", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(getErrorText(new Error("details"), en, "Failed", true)).toBe("details");
  });

  it("is the only way to the message of an error in the interface", () => {
    const files = ["app", "components", "hooks"].flatMap((folder) =>
      readdirSync(join(__dirname, "../..", folder), { recursive: true, encoding: "utf-8" })
        .filter((name) => /\.tsx?$/.test(name))
        .map((name) => join(__dirname, "../..", folder, name))
    );
    expect(files.length).toBeGreaterThan(40);
    expect(files.filter((file) => /\b(err|e|error|\w+Error)\.message\b|String\((err|error|e)\)/.test(readFileSync(file, "utf-8")))).toEqual([]);
  });
});
