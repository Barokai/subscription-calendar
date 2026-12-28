"use client";

import { formatIsoDate } from "@/lib/dates";
import type { UpcomingDay } from "@/lib/upcoming";
import { useI18n } from "@/lib/i18n";

interface UpcomingDaysProps {
  days: UpcomingDay[];
  /** Formats an amount in euros */
  formatAmount: (amount: number) => string;
  isDarkMode: boolean;
  userLocale: string;
  onDayClick: (date: string) => void;
}

/** The next payments as a list, for phones: their calendar has no room for names. */
export default function UpcomingDays({ days, formatAmount, isDarkMode, userLocale, onDayClick }: UpcomingDaysProps) {
  const { t, tpl } = useI18n();
  if (days.length === 0) {
    return null;
  }

  return (
    <section className={`sm:hidden mt-4 rounded-lg border ${isDarkMode ? "border-gray-700" : "border-gray-200"}`}>
      <h2 className="px-3 pt-3 pb-1 text-base font-semibold">{t.calendar.upcomingTitle}</h2>
      <ul className={`divide-y ${isDarkMode ? "divide-gray-700" : "divide-gray-200"}`}>
        {days.map(({ date, isCardBill, names, expenseTotal, incomeTotal }) => (
          <li key={`${date}-${isCardBill ? names[0] : ""}`}>
            <button
              type="button"
              onClick={() => onDayClick(date)}
              className="w-full px-3 py-2.5 flex items-center gap-3 text-left text-sm"
            >
              <span className={`w-14 flex-shrink-0 text-xs ${isDarkMode ? "text-gray-400" : "text-gray-600"}`}>
                {formatIsoDate(date, userLocale, {
                  weekday: "short",
                  day: "numeric",
                  month: "short",
                })}
              </span>
              <span className="flex-1 min-w-0 line-clamp-2">
                {isCardBill ? `💳 ${tpl(t.overlay.cardBillLabel, { name: names[0] })}` : names.join(", ")}
              </span>
              <span className="flex-shrink-0 text-right font-medium">
                {incomeTotal > 0 && (
                  <span className={`block ${isDarkMode ? "text-green-400" : "text-green-800"}`}>
                    +{formatAmount(incomeTotal)}
                  </span>
                )}
                {expenseTotal > 0 && <span className="block">−{formatAmount(expenseTotal)}</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
