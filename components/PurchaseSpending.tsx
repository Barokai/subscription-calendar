"use client";

import React, { useMemo, useState } from "react";
import type { CardPurchase } from "@/lib/card-purchases";
import { useI18n } from "@/lib/i18n";
import {
  getCategorySpending,
  getUnassignedPeople,
  PURCHASE_CATEGORIES,
  PURPOSE_SEPARATOR,
  type PurchaseCategory,
} from "@/lib/purchase-categories";
import { ROW_STYLE } from "@/lib/row-style";

interface PurchaseSpendingProps {
  /** In euros */
  purchases: CardPurchase[];
  year: number;
  isDarkMode: boolean;
  userLocale: string;
  onCategoryChange: (ids: string[], category: PurchaseCategory) => Promise<void>;
}

/** Card purchases of a year by category and shop. */
export default function PurchaseSpending({ purchases, year, isDarkMode, userLocale, onCategoryChange }: PurchaseSpendingProps) {
  const { t, tpl } = useI18n();
  const [error, setError] = useState<string | null>(null);
  const categories = useMemo(
    () => getCategorySpending(purchases.filter((purchase) => purchase.purchaseDate.startsWith(`${year}-`))),
    [purchases, year]
  );
  const people = useMemo(() => getUnassignedPeople(purchases), [purchases]);
  if (categories.length === 0) {
    return null;
  }

  const muted = isDarkMode ? "text-gray-400" : "text-gray-600";
  const total = categories.reduce((sum, { total: amount }) => sum + amount, 0);
  const format = (amount: number) => amount.toLocaleString(userLocale, { style: "currency", currency: "EUR" });

  const assign = async (ids: string[], category: PurchaseCategory) => {
    setError(null);
    try {
      await onCategoryChange(ids, category);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.purchaseCategories.changeFailed);
    }
  };

  return (
    <section className={`rounded-lg border p-4 ${isDarkMode ? "bg-gray-800 border-gray-700" : "bg-white border-gray-200"}`}>
      <h2 className="text-lg font-semibold">{tpl(t.purchaseCategories.title, { year })}</h2>
      <p className={`text-xs mb-3 ${muted}`}>{tpl(t.purchaseCategories.hint, { amount: format(total) })}</p>
      {people.length > 0 && (
        <div className={`mb-3 rounded-md border p-3 ${isDarkMode ? "border-blue-700 bg-blue-900/20" : "border-blue-200 bg-blue-50"}`}>
          <h3 className="text-sm font-medium">{t.purchaseCategories.peopleTitle}</h3>
          <p className={`text-xs mb-2 ${muted}`}>{t.purchaseCategories.peopleHint}</p>
          <ul className="text-sm">
            {people.map((person) => (
              <li key={person.name} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1.5">
                <span className="w-full sm:w-auto sm:flex-1 min-w-0">
                  <span className="block truncate">{person.name}</span>
                  <span className={`block truncate text-xs ${muted}`}>
                    {[...new Set(person.purchases.map((purchase) => purchase.description.split(PURPOSE_SEPARATOR).slice(1).join(" ")))].join(", ")}
                  </span>
                </span>
                <span className="tabular-nums">{format(person.total)}</span>
                <select
                  className={`px-2 py-1 rounded-md border text-xs ${
                    isDarkMode ? "bg-gray-800 border-gray-600 text-white" : "bg-white border-gray-300 text-gray-900"
                  }`}
                  aria-label={tpl(t.purchaseCategories.selectLabel, { name: person.name })}
                  value=""
                  onChange={(e) => void assign(person.purchases.map((p) => p.id), e.target.value as PurchaseCategory)}
                >
                  <option value="" disabled>{t.purchaseCategories.peopleSelect}</option>
                  {PURCHASE_CATEGORIES.map((key) => (
                    <option key={key} value={key}>{t.purchaseCategories.names[key]}</option>
                  ))}
                </select>
              </li>
            ))}
          </ul>
        </div>
      )}
      {error && <p className="mb-3 text-sm text-red-700 dark:text-red-300">{error}</p>}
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
