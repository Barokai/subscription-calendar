import { describe, expect, it } from "vitest";
import { findEntryProblem, isIsoDate } from "../entry-checks";

const entry = {
  name: "Netflix", amount: 12.99, frequency: "monthly", dayOfMonth: 31, startDate: "2026-01-31", endDate: null as string | null,
};

describe("findEntryProblem", () => {
  it.each([
    {}, { amount: 0.01 }, { amount: 99_999_999.99 }, { endDate: "2026-01-31", frequency: "once" }, { frequency: "biweekly" },
  ])("accepts %j", (fields) => {
    expect(findEntryProblem({ ...entry, ...fields })).toBeNull();
  });

  it.each([
    [{ name: "  " }, "nameRequired"],
    [{ amount: 0 }, "invalidAmount"], [{ amount: -5 }, "invalidAmount"], [{ amount: 1e12 }, "invalidAmount"], [{ amount: NaN }, "invalidAmount"],
    [{ dayOfMonth: 0 }, "invalidDay"], [{ dayOfMonth: 32 }, "invalidDay"], [{ dayOfMonth: 1.5 }, "invalidDay"], [{ dayOfMonth: NaN }, "invalidDay"],
    [{ frequency: "fortnightly" }, "invalidFrequency"],
    [{ startDate: "" }, "invalidDate"], [{ endDate: "2026-02-31" }, "invalidDate"],
    [{ endDate: "2026-01-30" }, "endBeforeStart"],
  ])("rejects %j", (fields, problem) => {
    expect(findEntryProblem({ ...entry, ...fields })).toBe(problem);
  });

  it("checks only what an update changes", () => {
    expect(findEntryProblem({ endDate: "2026-01-30" })).toBeNull();
    expect(findEntryProblem({ amount: -1 })).toBe("invalidAmount");
  });
});

describe("isIsoDate", () => {
  it("accepts only days that exist", () => {
    expect(["2024-02-29", "2026-02-29", "2026-1-1", "2026-13-01", "", null].map(isIsoDate)).toEqual([true, false, false, false, false, false]);
  });
});
