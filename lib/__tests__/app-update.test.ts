import { describe, expect, it } from "vitest";
import { isNewer, mayReload, type PageState } from "../app-update";

describe("isNewer", () => {
  it.each([
    ["1.0.1", "1.0.0", true],
    ["1.10.0", "1.9.9", true],
    ["2.0.0", "1.9.9", true],
    ["1.0.0", "1.0.0", false],
    ["1.0.9", "1.1.0", false],
    ["soon", "1.0.0", false],
    [undefined, "1.0.0", false],
    ["1.0.0", "", false],
  ])("%s after %s: %s", (candidate, current, expected) => {
    expect(isNewer(candidate, current)).toBe(expected);
  });
});

describe("mayReload", () => {
  const unused: PageState = { open: 180, untouched: 60, edited: false, dialogOpen: false, alreadyTried: false };

  it("allows it on a page nobody uses", () => {
    expect(mayReload(unused)).toBe(true);
  });

  it.each<Partial<PageState>>([
    { open: 179 }, { untouched: 59 }, { edited: true }, { dialogOpen: true }, { alreadyTried: true },
  ])("does not with %j", (change) => {
    expect(mayReload({ ...unused, ...change })).toBe(false);
  });
});
