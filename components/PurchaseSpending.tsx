"use client";

import React, { useMemo } from "react";
import type { CardPurchase } from "@/lib/card-purchases";
import type { CategoryQuestion } from "@/lib/category-questions";
import { useI18n } from "@/lib/i18n";
import { getCategorySpending, type PurchaseCategory } from "@/lib/purchase-categories";
import { ROW_STYLE } from "@/lib/row-style";
import { formatAmount } from "@/lib/format-amount";
import CategoryQuestions from "./CategoryQuestions";

interface PurchaseSpendingProps {
  /** In euros */
  purchases: CardPurchase[];
  /** Of all years */
  questions: CategoryQuestion[];
  year: number;
  isDarkMode: boolean;
  userLocale: string;
  onCategoryChange: (ids: string[], category: PurchaseCategory) => Promise<void>;
}

/** Card purchases of a year by category and shop. */
export default function PurchaseSpending({ purchases, questions, year, isDarkMode, userLocale, onCategoryChange }: PurchaseSpendingProps) {
  const { t, tpl } = useI18n();
  const categories = useMemo(
    () => getCategorySpending(purchases.filter((purchase) => purchase.purchaseDate.startsWith(`${year}-`))),
    [purchases, year]
  );
  if (categories.length === 0) {
    return null;
  }

  const muted = isDarkMode ? "text-gray-400" : "text-gray-600";
  const total = categories.reduce((sum, { total: amount }) => sum + amount, 0);
  const format = (amount: number) => formatAmount(amount, userLocale);

  return (
    <section className={`rounded-lg border p-4 ${isDarkMode ? "bg-gray-800 border-gray-700" : "bg-white border-gray-200"}`}>
      <h2 className="text-lg font-semibold">{tpl(t.purchaseCategories.title, { year })}</h2>
      <p className={`text-xs mb-3 ${muted}`}>{tpl(t.purchaseCategories.hint, { amount: format(total) })}</p>
      <CategoryQuestions
        questions={questions}
        isDarkMode={isDarkMode}
        formatAmount={format}
        onCategoryChange={onCategoryChange}
      />
      {categories.map((entry) => (
        <details key={entry.category}>
          <summary className="cursor-pointer rounded px-2 py-1.5 text-sm hover:bg-blue-500/10 dark:hover:bg-blue-400/10">
            <span className="font-medium">{t.purchaseCategories.names[entry.category]}</span>
            <span className="float-right font-semibold">{format(entry.total)}</span>
            <span className={`block mt-1 h-1.5 rounded-full ${isDarkMode ? "bg-gray-700" : "bg-gray-200"}`} aria-hidden="true">
              <span
                className="block h-full rounded-full bg-blue-500"
                style={{ width: `${Math.max(0, (entry.total / categories[0].total) * 100)}%` }}
              />
            </span>
          </summary>
          <ul className={`mt-1 mb-2 text-xs ${muted}`}>
            {entry.merchants.map((merchant) => (
              <li key={merchant.name} className={`flex justify-between gap-2 rounded px-2 py-1 ${ROW_STYLE}`}>
                <span className="truncate">{merchant.name}{merchant.count > 1 && ` × ${merchant.count}`}</span>
                <span className="tabular-nums whitespace-nowrap">{format(merchant.total)}</span>
              </li>
            ))}
          </ul>
        </details>
      ))}
    </section>
  );
}
