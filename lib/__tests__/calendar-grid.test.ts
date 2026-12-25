import { describe, expect, it } from "vitest";
import { getCalendarDays, getWeekdayNames } from "../calendar-grid";

const today = new Date(2026, 11, 25);
const label = (d: { day: number; month: number; year: number }) => `${d.year}/${d.month}/${d.day}`;

describe("getCalendarDays", () => {
  it("fills six weeks with days of the neighbouring months", () => {
    const days = getCalendarDays(2026, 11, 1, today); // December 1, 2026 is a Tuesday
    expect(days).toHaveLength(42);
    expect(label(days[0])).toBe("2026/10/30");
    expect(label(days[1])).toBe("2026/11/1");
    expect(label(days[31])).toBe("2026/11/31");
    expect(label(days[32])).toBe("2027/12/1");
    expect(days.filter((d) => d.isCurrentMonth)).toHaveLength(31);
    expect(days.filter((d) => d.isToday).map((d) => d.day)).toEqual([25]);
  });

  it("starts the week on the given day", () => {
    // February 1, 2026 is a Sunday
    expect(label(getCalendarDays(2026, 1, 0, today)[0])).toBe("2026/1/1");
    expect(label(getCalendarDays(2026, 1, 1, today)[0])).toBe("2026/0/26");
  });

  it("takes the days before January from the previous year", () => {
    expect(label(getCalendarDays(2026, 0, 1, today)[0])).toBe("2025/-1/29");
  });
});

describe("getWeekdayNames", () => {
  it("begins with the first day of the week", () => {
    expect(getWeekdayNames("en-US", 0)).toEqual(["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"]);
    expect(getWeekdayNames("en-US", 1)).toEqual(["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"]);
  });
});
