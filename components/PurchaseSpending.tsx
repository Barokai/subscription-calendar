"use client";

import React, { useMemo } from "react";
import type { CardPurchase } from "@/lib/card-purchases";
import { useI18n } from "@/lib/i18n";
import { getCategorySpending } from "@/lib/purchase-categories";

interface PurchaseSpendingProps {
  /** In euros */
  purchases: CardPurchase[];
  year: number;
  isDarkMode: boolean;
  userLocale: string;
}

/** Card purchases of a year by category and shop. */
export default function PurchaseSpending({ purchases, year, isDarkMode, userLocale }: PurchaseSpendingProps) {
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
  const format = (amount: number) => amount.toLocaleString(userLocale, { style: "currency", currency: "EUR" });

  return (
    <section className={`rounded-lg border p-4 ${isDarkMode ? "bg-gray-800 border-gray-700" : "bg-white border-gray-200"}`}>
      <h2 className="text-lg font-semibold">{tpl(t.purchaseCategories.title, { year })}</h2>
      <p className={`text-xs mb-3 ${muted}`}>{tpl(t.purchaseCategories.hint, { amount: format(total) })}</p>
      {categories.map((entry) => (
        <details key={entry.category} className="py-1.5">
          <summary className="cursor-pointer text-sm">
            <span className="font-medium">{t.purchaseCategories.names[entry.category]}</span>
            <span className="float-right font-semibold">{format(entry.total)}</span>
            <span className={`block mt-1 h-1.5 rounded-full ${isDarkMode ? "bg-gray-700" : "bg-gray-200"}`} aria-hidden="true">
              <span
                className="block h-full rounded-full bg-blue-500"
                style={{ width: `${Math.max(0, (entry.total / categories[0].total) * 100)}%` }}
              />
            </span>
          </summary>
          <ul className={`mt-2 mb-1 text-xs space-y-1 ${muted}`}>
            {entry.merchants.map((merchant) => (
              <li key={merchant.name} className="flex justify-between gap-2">
                <span className="truncate">{merchant.name}{merchant.count > 1 && ` × ${merchant.count}`}</span>
                <span>{format(merchant.total)}</span>
              </li>
            ))}
          </ul>
        </details>
      ))}
    </section>
  );
}
