import { toIsoDate } from "@/lib/frequency-utils";

/** The day where the user is, or one some days later (YYYY-MM-DD). */
export function getTodayIso(daysLater = 0): string {
  const today = new Date();
  const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() + daysLater);
  return toIsoDate(day.getFullYear(), day.getMonth(), day.getDate());
}

/** Show a stored day (YYYY-MM-DD). Never use `new Date(iso)` for that: it means midnight in UTC, the day before in America. */
export function formatIsoDate(iso: string, locale: string, options?: Intl.DateTimeFormatOptions): string {
  return new Date(`${iso}T00:00:00`).toLocaleDateString(locale, options);
}
