"use client";

import { useI18n } from "@/lib/i18n";
import LanguageSwitcher from "./LanguageSwitcher";

interface CalendarHeaderProps {
  currentDate: Date;
  /** Formatted amounts */
  expenseTotal: string;
  incomeTotal: string;
  inDemoMode: boolean;
  isDarkMode: boolean;
  userLocale: string;
  onNavigate: (direction: number) => void;
  onToggleDarkMode: () => void;
  onSignOut: () => void;
  onShowExpenses: () => void;
  onShowIncomes: () => void;
  onAdd: () => void;
  onImport: () => void;
}

/** Theme, language and sign-out; month navigation, totals of the month, add and import. */
export default function CalendarHeader({
  currentDate,
  expenseTotal,
  incomeTotal,
  inDemoMode,
  isDarkMode,
  userLocale,
  onNavigate,
  onToggleDarkMode,
  onSignOut,
  onShowExpenses,
  onShowIncomes,
  onAdd,
  onImport,
}: CalendarHeaderProps) {
  const { t } = useI18n();

  return (
    <>
      {/* Utility bar: theme + language + sign-out */}
      <div className="flex justify-end items-center gap-2 mb-3">
        {!inDemoMode && (
          <button
            onClick={onSignOut}
            className="h-8 px-2.5 rounded-full border border-gray-600 hover:bg-gray-700 transition-colors flex items-center gap-1.5 text-xs text-gray-300"
            aria-label={t.nav.signOut}
            title={t.nav.signOut}
          >
            <span>↩</span>
            <span className="hidden sm:inline">{t.nav.signOut}</span>
          </button>
        )}
        <button
          onClick={onToggleDarkMode}
          className="w-8 h-8 rounded-full border border-gray-600 hover:bg-gray-700 transition-colors flex items-center justify-center text-base leading-none"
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
            className="w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center mr-2 bg-gray-800 text-white hover:bg-gray-700 transition-colors"
          >
            &lt;
          </button>
          <button
            onClick={() => onNavigate(1)}
            className="w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center mr-4 bg-gray-800 text-white hover:bg-gray-700 transition-colors"
          >
            &gt;
          </button>
          <h1 className="text-xl sm:text-2xl font-bold">
            {currentDate.toLocaleString(userLocale, { month: "long" })}{" "}{currentDate.getFullYear()}
          </h1>
        </div>

        <div className="w-full xl:w-auto flex flex-col gap-2">
          {/* Spend + income always side by side */}
          <div className="flex flex-row gap-3 sm:gap-5">
            <div
              className="text-left cursor-pointer group relative flex-1"
              onClick={onShowExpenses}
              onMouseEnter={() => window.innerWidth > 768 && onShowExpenses()}
            >
              <div className="text-xs sm:text-sm text-gray-400">{t.nav.monthlySpend}</div>
              <div className="text-lg sm:text-2xl font-bold group-hover:text-blue-500 transition-colors">
                {expenseTotal}
                <span className="hidden group-hover:inline-block ml-2 text-xs">📊</span>
              </div>
            </div>

            <div
              className="text-left cursor-pointer group relative flex-1"
              onClick={onShowIncomes}
              onMouseEnter={() => window.innerWidth > 768 && onShowIncomes()}
            >
              <div className="text-xs sm:text-sm text-gray-400">{t.nav.monthlyIncome}</div>
              <div className="text-lg sm:text-2xl font-bold text-green-400 group-hover:text-green-300 transition-colors">
                {incomeTotal}
                <span className="hidden group-hover:inline-block ml-2 text-xs">📊</span>
              </div>
            </div>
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
