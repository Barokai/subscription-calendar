export interface CalendarDay {
  day: number;
  /** 0-based and relative to `year`; only valid within it for days of the current month */
  month: number;
  year: number;
  isCurrentMonth?: boolean;
  isToday?: boolean;
}

/** Always six weeks, so that the calendar keeps its height. */
const DAYS_SHOWN = 42;

/** Days shown for a month, filled up with days of the previous and the next month. */
export function getCalendarDays(year: number, month: number, firstDayOfWeek: number, today: Date): CalendarDay[] {
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrevMonth = new Date(year, month, 0).getDate();
  const leadingDays = (new Date(year, month, 1).getDay() + 7 - firstDayOfWeek) % 7;

  return Array.from({ length: DAYS_SHOWN }, (_, index): CalendarDay => {
    const day = index - leadingDays + 1;
    if (day < 1) {
      return { day: daysInPrevMonth + day, month: month - 1, year: month === 0 ? year - 1 : year };
    }
    if (day > daysInMonth) {
      return { day: day - daysInMonth, month: month + 1, year: month === 11 ? year + 1 : year };
    }
    return {
      day,
      month,
      year,
      isCurrentMonth: true,
      isToday: today.getDate() === day && today.getMonth() === month && today.getFullYear() === year,
    };
  });
}

/** 0 = Sunday, 1 = Monday */
export const getFirstDayOfWeek = (locale: string): number => (locale.startsWith("de") ? 1 : 0);

/** Short names, e.g. "MO", beginning with the first day of the week. */
export function getWeekdayNames(locale: string, firstDayOfWeek: number): string[] {
  return Array.from({ length: 7 }, (_, i) =>
    // January 1, 2023 was a Sunday
    new Date(2023, 0, 1 + firstDayOfWeek + i).toLocaleString(locale, { weekday: "short" }).toUpperCase()
  );
}
