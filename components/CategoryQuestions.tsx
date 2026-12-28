"use client";

import { getErrorText } from "@/lib/error-text";
import React, { useState } from "react";
import type { CategoryQuestion } from "@/lib/category-questions";
import { useI18n } from "@/lib/i18n";
import { PURCHASE_CATEGORIES, type PurchaseCategory } from "@/lib/purchase-categories";

interface CategoryQuestionsProps {
  questions: CategoryQuestion[];
  isDarkMode: boolean;
  formatAmount: (amount: number) => string;
  onCategoryChange: (ids: string[], category: PurchaseCategory) => Promise<void>;
}

const MAX_SHOWN = 5;

/** Asks for the category of payments that the app cannot assign by itself. */
export default function CategoryQuestions({ questions, isDarkMode, formatAmount, onCategoryChange }: CategoryQuestionsProps) {
  const { t, tpl } = useI18n();
  const [error, setError] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  if (questions.length === 0) {
    return null;
  }

  const muted = isDarkMode ? "text-gray-400" : "text-gray-600";
  const assign = async (ids: string[], category: PurchaseCategory) => {
    setError(null);
    try {
      await onCategoryChange(ids, category);
    } catch (err) {
      setError(getErrorText(err, t, t.purchaseCategories.changeFailed));
    }
  };

  return (
    <div className={`mb-3 rounded-md border p-3 ${isDarkMode ? "border-blue-700 bg-blue-900/20" : "border-blue-200 bg-blue-50"}`}>
      <h3 className="text-sm font-medium">{tpl(t.categoryQuestions.title, { count: questions.length })}</h3>
      <p className={`text-xs mb-2 ${muted}`}>{t.categoryQuestions.hint}</p>
      <ul className="text-sm">
        {(showAll ? questions : questions.slice(0, MAX_SHOWN)).map(({ name, details, total, ids, suggestion }) => (
          <li key={ids[0]} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1.5">
            <span className="w-full sm:w-auto sm:flex-1 min-w-0">
              <span className="block truncate">{name}{ids.length > 1 && ` × ${ids.length}`}</span>
              {details && <span className={`block truncate text-xs ${muted}`} title={details}>{details}</span>}
            </span>
            <span className="tabular-nums">{formatAmount(total)}</span>
            {suggestion && (
              <button
                type="button"
                className="px-2 py-1 rounded-md bg-blue-600 text-white text-xs"
                aria-label={tpl(t.categoryQuestions.accept, { name, category: t.purchaseCategories.names[suggestion] })}
                onClick={() => void assign(ids, suggestion)}
              >
                {t.purchaseCategories.names[suggestion]}?
              </button>
            )}
            <select
              className={`px-2 py-1 rounded-md border text-xs ${
                isDarkMode ? "bg-gray-800 border-gray-600 text-white" : "bg-white border-gray-300 text-gray-900"
              }`}
              aria-label={tpl(t.purchaseCategories.selectLabel, { name })}
              value=""
              onChange={(e) => void assign(ids, e.target.value as PurchaseCategory)}
            >
              <option value="" disabled>{t.categoryQuestions.select}</option>
              {PURCHASE_CATEGORIES.map((key) => (
                <option key={key} value={key}>{t.purchaseCategories.names[key]}</option>
              ))}
            </select>
          </li>
        ))}
      </ul>
      {questions.length > MAX_SHOWN && (
        <button type="button" className="mt-1 text-xs underline" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>
          {showAll ? t.categoryQuestions.showLess : tpl(t.categoryQuestions.showAll, { count: questions.length })}
        </button>
      )}
      {error && <p className="mt-2 text-sm text-red-700 dark:text-red-300">{error}</p>}
    </div>
  );
}
