"use client";

import { useState } from "react";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { useI18n } from "@/lib/i18n";
import { getServiceColor } from "@/lib/icons";
import { groupByCategory } from "@/lib/pie-slices";
import ModalBackdrop from "./modal-backdrop";
import PieChart, { type ChartEntry } from "./PieChart";

interface MonthChartProps {
  kind: "expenses" | "income";
  /** Entries with their total of the month, in euros */
  entries: { name: string; amount: number; color?: string | null; category?: string | null }[];
  total: number;
  isDarkMode: boolean;
  userLocale: string;
  onClose: () => void;
}

/** Always the same color for a name */
function getCategoryColor(name: string): string {
  const hash = [...name].reduce((sum, letter) => letter.charCodeAt(0) + ((sum << 5) - sum), 0);
  return `hsl(${Math.abs(hash) % 360}, 60%, 55%)`;
}

/** What a month's expenses or incomes consist of. */
export default function MonthChart({ kind, entries, total, isDarkMode, userLocale, onClose }: MonthChartProps) {
  const { t, tpl } = useI18n();
  const isIncome = kind === "income";
  const [byCategory, setByCategory] = useState(!isIncome);
  useEscapeKey(onClose, true);

  const formatAmount = (amount: number) => amount.toLocaleString(userLocale, { style: "currency", currency: "EUR" });
  // Without ",00": there is little room in the middle
  const shortTotal = total.toLocaleString(userLocale, { style: "currency", currency: "EUR", trailingZeroDisplay: "stripIfInteger" });

  const items = entries
    .filter(({ amount }) => amount > 0)
    .sort((a, b) => b.amount - a.amount)
    .map(({ name, amount, color, category = null }) => ({
      name, amount, category, color: `#${getServiceColor(name, color)}`,
    }));
  const shown: ChartEntry[] = byCategory
    ? groupByCategory(items, t.monthChart.uncategorized).map((group) => ({ ...group, color: getCategoryColor(group.name) }))
    : items;
  // Shops that refunded more than was spent there have no slice, but lower the total.
  const refunds = items.reduce((sum, { amount }) => sum + amount, 0) - total;

  return (
    <ModalBackdrop onClose={onClose} panelClassName="sm:max-w-2xl">
      <div className={`relative p-4 sm:p-6 ${isDarkMode ? "bg-gray-800 text-white" : "bg-white text-gray-800"}`}>
        <button
          type="button"
          onClick={onClose}
          className="absolute top-2 right-2 sm:top-4 sm:right-4 w-8 h-8 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
          aria-label={t.monthChart.closeButton}
        >
          ✕
        </button>

        <h2 className="text-xl sm:text-2xl font-bold text-center px-8 mb-1 sm:mb-2">
          {isIncome ? t.monthChart.incomeTitle : t.monthChart.expensesTitle}
        </h2>
        <p className={`text-2xl sm:text-3xl font-bold text-center mb-3 ${isIncome ? "text-green-800 dark:text-green-400" : ""}`}>
          {formatAmount(total)}
        </p>
        {refunds > 0.005 && (
          <p className="-mt-2 mb-3 text-center text-sm text-gray-600 dark:text-gray-400">
            {tpl(t.monthChart.refundsSubtracted, { amount: formatAmount(refunds) })}
          </p>
        )}

        {items.length === 0 ? (
          <p className="py-4 text-center text-sm text-gray-600 dark:text-gray-400">
            {isIncome ? t.budgetChart.noIncome : t.monthChart.noExpenses}
          </p>
        ) : (
          <>
            {!isIncome && (
              <div className="flex justify-center gap-2 mb-4">
                {[
                  { label: t.monthChart.viewByCategory, value: true },
                  { label: t.monthChart.viewByItem, value: false },
                ].map(({ label, value }) => (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={byCategory === value}
                    onClick={() => setByCategory(value)}
                    className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                      byCategory === value
                        ? "bg-blue-600 text-white"
                        : "bg-gray-200 text-gray-700 hover:bg-gray-300 dark:bg-gray-700 dark:text-gray-300 dark:hover:bg-gray-600"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
            <PieChart
              key={String(byCategory)}
              entries={shown}
              total={shortTotal}
              totalClassName={isIncome ? "fill-green-800 dark:fill-green-400" : "fill-black dark:fill-white"}
              formatAmount={formatAmount}
            />
          </>
        )}
      </div>
    </ModalBackdrop>
  );
}
