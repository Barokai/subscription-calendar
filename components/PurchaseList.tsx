"use client";

import { getErrorText } from "@/lib/error-text";
import React, { useState } from "react";
import { getCardColor, getDebitDate } from "@/lib/card-bills";
import type { CardPurchase } from "@/lib/card-purchases";
import type { CreditCard } from "@/lib/credit-cards";
import { useI18n } from "@/lib/i18n";
import {
  getMerchant,
  getPurchaseCategory,
  getPurchasesOfMerchant,
  PURCHASE_CATEGORIES,
  type PurchaseCategory,
} from "@/lib/purchase-categories";

interface PurchaseListProps {
  /** Those to show */
  purchases: CardPurchase[];
  /** For changing the category of all purchases from the same shop */
  allPurchases: CardPurchase[];
  creditCards: CreditCard[];
  isDarkMode: boolean;
  formatAmount: (amount: number, currency: string) => string;
  formatDate: (iso: string) => string;
  onRemove: (id: string) => Promise<void>;
  onCategoryChange: (ids: string[], category: PurchaseCategory) => Promise<void>;
}

/** Card purchases of a day with their category. */
export default function PurchaseList({
  purchases,
  allPurchases,
  creditCards,
  isDarkMode,
  formatAmount,
  formatDate,
  onRemove,
  onCategoryChange,
}: PurchaseListProps) {
  const { t, tpl } = useI18n();
  const [error, setError] = useState<string | null>(null);
  // The purchase whose category was just changed: its shop may have more
  const [changedId, setChangedId] = useState<string | null>(null);

  const run = async (action: () => Promise<void>, failedMessage: string) => {
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(getErrorText(err, t, failedMessage));
    }
  };

  const remove = (purchase: CardPurchase) => {
    if (window.confirm(tpl(t.overlay.removePurchaseConfirm, { name: purchase.description }))) {
      void run(() => onRemove(purchase.id), t.overlay.removePurchaseFailed);
    }
  };

  const changeCategory = (ids: string[], category: PurchaseCategory) =>
    run(() => onCategoryChange(ids, category), t.purchaseCategories.changeFailed);

  return (
    <>
      <ul className="space-y-2">
        {purchases.map((purchase) => {
          const card = creditCards.find((c) => c.id === purchase.creditCardId);
          const category = getPurchaseCategory(purchase);
          const others =
            purchase.id === changedId
              ? getPurchasesOfMerchant(allPurchases, purchase.description).filter((p) => getPurchaseCategory(p) !== category)
              : [];
          return (
            <li key={purchase.id} className={`p-3 rounded-lg ${isDarkMode ? "bg-gray-700" : "bg-gray-100"}`}>
              <div className="flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <div className="font-medium truncate" title={purchase.description}>{purchase.description}</div>
                  {card && (
                    <div className="text-xs truncate">
                      <span style={{ color: getCardColor(card, creditCards) }} aria-hidden="true">●</span>{" "}{tpl(t.overlay.debitedOn, {
                        name: card.name,
                        date: formatDate(getDebitDate(purchase.purchaseDate, card)),
                      })}
                    </div>
                  )}
                  {purchase.creditCardId === null && (
                    <div className="text-xs truncate">🏦 {t.bankPurchases.account}</div>
                  )}
                </div>
                <span className="flex-shrink-0 text-sm">{formatAmount(purchase.amount, purchase.currency)}</span>
                <button
                  type="button"
                  onClick={() => remove(purchase)}
                  className="flex-shrink-0 text-xs px-2 py-1 rounded border border-red-300 dark:border-red-700 text-red-700 dark:text-red-300"
                  aria-label={tpl(t.overlay.removePurchaseButton, { name: purchase.description })}
                >
                  ✕
                </button>
              </div>
              <select
                className={`mt-2 px-2 py-1 rounded-md border text-xs ${
                  isDarkMode ? "bg-gray-800 border-gray-600 text-white" : "bg-white border-gray-300 text-gray-900"
                }`}
                aria-label={tpl(t.purchaseCategories.selectLabel, { name: purchase.description })}
                value={category}
                onChange={(e) => {
                  setChangedId(purchase.id);
                  void changeCategory([purchase.id], e.target.value as PurchaseCategory);
                }}
              >
                {PURCHASE_CATEGORIES.map((key) => (
                  <option key={key} value={key}>{t.purchaseCategories.names[key]}</option>
                ))}
              </select>
              {others.length > 0 && (
                <button
                  type="button"
                  className="ml-2 text-xs underline"
                  onClick={() => changeCategory(others.map((p) => p.id), category)}
                >
                  {tpl(t.purchaseCategories.applyToAll, { name: getMerchant(purchase.description), count: others.length })}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {error && <p className="mt-2 text-sm text-red-700 dark:text-red-300">{error}</p>}
    </>
  );
}
