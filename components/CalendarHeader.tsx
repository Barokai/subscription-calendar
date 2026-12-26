"use client";

import { useI18n } from "@/lib/i18n";
import LanguageSwitcher from "./LanguageSwitcher";

interface CalendarHeaderProps {
  currentDate: Date;
  /** Formatted amounts */
  expenseTotal: string;
  incomeTotal: string;
  /** Income minus expenses */
  left: string;
  isLeftNegative: boolean;
  isCurrentMonth: boolean;
  isFutureMonth: boolean;
  inDemoMode: boolean;
  isDarkMode: boolean;
  userLocale: string;
  onNavigate: (direction: number) => void;
  onToday: () => void;
  onToggleDarkMode: () => void;
  onSignOut: () => void;
  onShowExpenses: () => void;
  onShowIncomes: () => void;
  onShowBudget: () => void;
  onAdd: () => void;
  onImport: () => void;
}

/** Theme, language and sign-out; month navigation, totals of the month, add and import. */
export default function CalendarHeader({
  currentDate,
  expenseTotal,
  incomeTotal,
  left,
  isLeftNegative,
  isCurrentMonth,
  isFutureMonth,
  inDemoMode,
  isDarkMode,
  userLocale,
  onNavigate,
  onToday,
  onToggleDarkMode,
  onSignOut,
  onShowExpenses,
  onShowIncomes,
  onShowBudget,
  onAdd,
  onImport,
}: CalendarHeaderProps) {
  const { t } = useI18n();

  const statLabel = `text-xs sm:text-sm ${isDarkMode ? "text-gray-400" : "text-gray-600"}`;
  const statValue = "text-base sm:text-2xl font-bold whitespace-nowrap";
  const green = isDarkMode ? "text-green-400" : "text-green-800";
  const red = isDarkMode ? "text-red-400" : "text-red-600";

  return (
    <>
      {/* Utility bar: theme + language + sign-out */}
      <div className="flex justify-end items-center gap-2 mb-3">
        {!inDemoMode && (
          <button
            onClick={onSignOut}
            className="h-8 px-2.5 rounded-full border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors flex items-center gap-1.5 text-xs text-gray-700 dark:text-gray-300"
            aria-label={t.nav.signOut}
            title={t.nav.signOut}
          >
            <span>↩</span>
            <span className="hidden sm:inline">{t.nav.signOut}</span>
          </button>
        )}
        <button
          onClick={onToggleDarkMode}
          className="w-8 h-8 rounded-full border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors flex items-center justify-center text-base leading-none"
          aria-label={isDarkMode ? t.nav.switchToLightMode : t.nav.switchToDarkMode}
          title={isDarkMode ? t.nav.switchToLightMode : t.nav.switchToDarkMode}
        >
          {isDarkMode ? "☀️" : "🌙"}
        </button>
        <LanguageSwitcher isDarkMode={isDarkMode} />
      </div>

      <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center mb-5 gap-4">
        <div className="flex items-center">
          <button
            onClick={() => onNavigate(-1)}
            aria-label={t.nav.previousMonth}
            title={t.nav.previousMonth}
            className="w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center mr-2 bg-gray-800 text-white hover:bg-gray-700 transition-colors"
          >
            &lt;
          </button>
          <button
            onClick={() => onNavigate(1)}
            aria-label={t.nav.nextMonth}
            title={t.nav.nextMonth}
            className="w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center mr-4 bg-gray-800 text-white hover:bg-gray-700 transition-colors"
          >
            &gt;
          </button>
          <h1 className="text-xl sm:text-2xl font-bold">
            {currentDate.toLocaleString(userLocale, { month: "long" })}{" "}{currentDate.getFullYear()}
          </h1>
          {!isCurrentMonth && (
            <button
              onClick={onToday}
              className={`ml-3 px-3 py-1 rounded-full border text-sm transition-colors ${
                isDarkMode ? "border-gray-600 hover:bg-gray-700" : "border-gray-300 hover:bg-gray-100"
              }`}
            >
              {t.nav.today}
            </button>
          )}
        </div>

        <div className="w-full xl:w-auto flex flex-col gap-2">
          <div className="grid grid-cols-3 items-end gap-3 sm:gap-6">
            <button type="button" onClick={onShowExpenses} title={t.nav.showExpenses} className="text-left group">
              <span className={`block ${statLabel} group-hover:underline`}>{t.nav.expenses} 📊</span>
              <span className={`block ${statValue}`}>{expenseTotal}</span>
            </button>
            <button type="button" onClick={onShowIncomes} title={t.nav.showIncome} className="text-left group">
              <span className={`block ${statLabel} group-hover:underline`}>{t.nav.income} 📊</span>
              <span className={`block ${statValue} ${green}`}>{incomeTotal}</span>
            </button>
            <button type="button" onClick={onShowBudget} title={t.nav.showBudget} className="text-left group">
              <span className={`block ${statLabel} group-hover:underline`}>{isFutureMonth ? t.nav.leftBeforePurchases : t.nav.left} 📊</span>
              <span className={`block ${statValue} ${isLeftNegative ? red : green}`}>{left}</span>
            </button>
          </div>

          {/* Action buttons — demo toggle lives in the footer */}
          <div className="flex gap-2">
            <button
              onClick={onAdd}
              className="flex-1 px-2 py-2 rounded-md bg-blue-600 text-white hover:bg-blue-500 transition-colors text-xs sm:text-sm font-medium text-left"
            >
              ➕ {t.nav.addSubscriptionButton}
            </button>
            {!inDemoMode && (
              <button
                onClick={onImport}
                className="flex-1 px-2 py-2 rounded-md bg-gray-700 text-white hover:bg-gray-600 transition-colors text-xs sm:text-sm font-medium text-left"
              >
                ⬆️ {t.nav.importFromCsv}
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
