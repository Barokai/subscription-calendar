import { describe, expect, it } from "vitest";
import { getOwnEntries, isOwnEntry } from "../ownership";

const mine = { userId: "me" };
const shared = { userId: "someone else" };

describe("ownership", () => {
  it("separates own entries from shared ones", () => {
    expect(getOwnEntries([mine, shared], "me")).toEqual([mine]);
  });

  it("treats nothing as own while the user is unknown, so that shared entries cannot be edited", () => {
    expect(isOwnEntry(mine, null)).toBe(false);
    expect(getOwnEntries([mine, shared], null)).toEqual([]);
  });
});
