import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { getErrorText, UserError } from "../error-text";

describe("getErrorText", () => {
  it("hides server messages outside of development", () => {
    expect(getErrorText(new Error('relation "secret" does not exist'), "Failed", false)).toBe("Failed");
    expect(getErrorText("text", "Failed", false)).toBe("Failed");
    expect(getErrorText(new UserError("Enter an amount"), "Failed", false)).toBe("Enter an amount");
  });

  it("shows them in development", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(getErrorText(new Error("details"), "Failed", true)).toBe("details");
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
