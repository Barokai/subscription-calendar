import { describe, expect, it } from "vitest";
import { parseDayOfMonth } from "../frequency-utils";

describe("parseDayOfMonth", () => {
  it.each([["1", 1], ["05", 5], ["31", 31]])("reads %j", (text, day) => {
    expect(parseDayOfMonth(text)).toBe(day);
  });

  it.each(["", "0", "32", "125", "1.5", "-3", "x"])("refuses %j instead of guessing a day", (text) => {
    expect(parseDayOfMonth(text)).toBeNull();
  });
});
