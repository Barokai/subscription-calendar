import { afterEach, describe, expect, it, vi } from "vitest";
import { formatIsoDate, getTodayIso } from "../dates";

const inTimeZone = (zone: string) => vi.stubEnv("TZ", zone);
afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe("formatIsoDate", () => {
  it.each(["America/Los_Angeles", "UTC", "Europe/Vienna", "Pacific/Auckland"])("shows the same day in %s", (zone) => {
    inTimeZone(zone);
    expect(new Date().getTimezoneOffset() === 0).toBe(zone === "UTC");
    expect(formatIsoDate("2026-03-01", "de-AT", { day: "2-digit", month: "2-digit", year: "numeric" })).toBe("01.03.2026");
    expect(formatIsoDate("2026-03-01", "en-US", { weekday: "long" })).toBe("Sunday");
  });
});

describe("getTodayIso", () => {
  it("is the day where the user is", () => {
    vi.useFakeTimers({ now: new Date("2026-03-01T02:00:00Z") });
    inTimeZone("America/Los_Angeles");
    expect(getTodayIso()).toBe("2026-02-28");
    inTimeZone("Europe/Vienna");
    expect(getTodayIso()).toBe("2026-03-01");
    expect(getTodayIso(31)).toBe("2026-04-01");
  });
});
