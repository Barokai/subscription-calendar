"use client";

import { formatIsoDate } from "@/lib/dates";
import { isValidAmount } from "@/lib/entry-checks";
import { getErrorText } from "@/lib/error-text";
import React, { useMemo, useState } from "react";
import type { CardPurchase } from "@/lib/card-purchases";
import type { CreditCard } from "@/lib/credit-cards";
import { toIsoDate } from "@/lib/frequency-utils";
import { useI18n } from "@/lib/i18n";
import { getPurchasesOfMonth } from "@/lib/month-totals";
import { PURCHASE_CATEGORIES, type PurchaseCategory } from "@/lib/purchase-categories";
import {
  getAverageSpending,
  getIncompleteSources,
  getLimitProgress,
  getLimitShops,
  isSameTarget,
  type LimitKind,
  type LimitTarget,
  type SpendingLimit,
  type SpendingLimitInput,
} from "@/lib/spending-limits";

interface SpendingLimitsProps {
  limits: SpendingLimit[];
  loading: boolean;
  loadError: string | null;
  /** All purchases, in euros */
  purchases: CardPurchase[];
  creditCards: CreditCard[];
  /** 0-based */
  month: number;
  year: number;
  isDarkMode: boolean;
  userLocale: string;
  onAdd: (input: SpendingLimitInput) => Promise<void>;
  onUpdate: (id: string, amount: number) => Promise<void>;
  onRemove: (id: string) => Promise<void>;
}

/** Monthly limits for categories and shops, with what is left in the month shown. */
export default function SpendingLimits({
  limits,
  loading,
  loadError,
  purchases,
  creditCards,
  month,
  year,
  isDarkMode,
  userLocale,
  onAdd,
  onUpdate,
  onRemove,
}: SpendingLimitsProps) {
  const { t, tpl } = useI18n();
  // The limit in the form, or "new"
  const [editing, setEditing] = useState<SpendingLimit | "new" | null>(null);
  const [chosen, setChosen] = useState("");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const monthPurchases = useMemo(() => getPurchasesOfMonth(purchases, month, year), [purchases, month, year]);
  const progress = useMemo(() => getLimitProgress(limits, monthPurchases), [limits, monthPurchases]);
  const shops = useMemo(() => getLimitShops(purchases), [purchases]);
  const target = useMemo((): LimitTarget | null => {
    if (editing !== "new") {
      return editing;
    }
    const separator = chosen.indexOf(":");
    return separator < 0
      ? null
      : { kind: chosen.slice(0, separator) as LimitKind, target: chosen.slice(separator + 1) };
  }, [editing, chosen]);
  const average = useMemo(() => target && getAverageSpending(purchases, target, new Date()), [purchases, target]);

  if (loading) {
    return null;
  }

  const format = (value: number) => value.toLocaleString(userLocale, { style: "currency", currency: "EUR" });
  const getName = ({ kind, target: name }: LimitTarget) =>
    kind === "category" ? t.purchaseCategories.names[name as PurchaseCategory] ?? name : name;
  const isFree = (option: LimitTarget) => !limits.some((limit) => isSameTarget(limit, option));
  const freeCategories = PURCHASE_CATEGORIES.filter((category) => isFree({ kind: "category", target: category }));
  const freeShops = shops.filter((shop) => isFree({ kind: "shop", target: shop }));
  const now = new Date();
  const today = toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
  const importedUntil = getIncompleteSources(purchases, month, year, today).map(({ creditCardId, date }) =>
    tpl(t.limits.until, {
      name: creditCardId === null ? t.bankPurchases.account : creditCards.find((card) => card.id === creditCardId)?.name ?? "–",
      date: formatIsoDate(date, userLocale, { day: "numeric", month: "long" }),
    })
  );

  const openForm = (limit: SpendingLimit | "new") => {
    setEditing(limit);
    setChosen("");
    setAmount(limit === "new" ? "" : String(limit.amount));
    setError(null);
  };

  const run = async (action: () => Promise<void>) => {
    setSaving(true);
    setError(null);
    try {
      await action();
      setEditing(null);
    } catch (err) {
      setError(getErrorText(err, t, t.limits.saveFailed));
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const value = Math.round(parseFloat(amount) * 100) / 100;
    if (!target) {
      setError(t.limits.errorTarget);
    } else if (!isValidAmount(value)) {
      setError(t.limits.errorAmount);
    } else {
      void run(() => (editing === "new" ? onAdd({ ...target, amount: value }) : onUpdate((editing as SpendingLimit).id, value)));
    }
  };

  const muted = "text-gray-600 dark:text-gray-400";
  const inputCls = `w-full px-3 py-2 rounded-md border text-sm ${
    isDarkMode ? "bg-gray-700 border-gray-600 text-white" : "bg-white border-gray-300 text-gray-900"
  }`;
  const secondary = "px-3 py-1.5 rounded-md border text-sm border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-50";

  const form = (
    <form
      onSubmit={handleSubmit}
      noValidate
      className={`mt-3 rounded-md border p-3 space-y-3 ${isDarkMode ? "border-gray-600" : "border-gray-300"}`}
    >
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex-1">
          <label htmlFor="limit-target" className="block text-sm font-medium mb-1">{t.limits.targetLabel}</label>
          {editing === "new" ? (
            <select
              id="limit-target"
              autoFocus
              className={inputCls}
              value={chosen}
              onChange={(e) => setChosen(e.target.value)}
            >
              <option value="">{t.limits.targetPlaceholder}</option>
              <optgroup label={t.limits.categories}>
                {freeCategories.map((category) => (
                  <option key={category} value={`category:${category}`}>{t.purchaseCategories.names[category]}</option>
                ))}
              </optgroup>
              {freeShops.length > 0 && (
                <optgroup label={t.limits.shops}>
                  {freeShops.map((shop) => <option key={shop} value={`shop:${shop}`}>{shop}</option>)}
                </optgroup>
              )}
            </select>
          ) : (
            <output id="limit-target" className="block py-2 text-sm">{target && getName(target)}</output>
          )}
        </div>
        <div className="sm:w-40">
          <label htmlFor="limit-amount" className="block text-sm font-medium mb-1">{t.limits.amountLabel}</label>
          <input
            id="limit-amount"
            type="number"
            min="0.01"
            step="0.01"
            autoFocus={editing !== "new"}
            className={inputCls}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </div>
      </div>
      {average !== null && <p className={`text-xs ${muted}`}>{tpl(t.limits.average, { amount: format(average) })}</p>}
      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={saving}
          className="px-3 py-1.5 rounded-md text-sm bg-blue-600 hover:bg-blue-500 text-white font-medium disabled:opacity-50"
        >
          {t.limits.saveButton}
        </button>
        <button type="button" onClick={() => setEditing(null)} disabled={saving} className={secondary}>
          {t.limits.cancelButton}
        </button>
        {editing && editing !== "new" && (
          <button
            type="button"
            onClick={() => void run(() => onRemove(editing.id))}
            disabled={saving}
            className="ml-auto px-3 py-1.5 rounded-md border text-sm border-red-300 dark:border-red-700 text-red-700 dark:text-red-400 disabled:opacity-50"
          >
            {t.limits.removeButton}
          </button>
        )}
      </div>
    </form>
  );

  return (
    <section
      className={`rounded-lg border p-4 ${isDarkMode ? "bg-gray-800 border-gray-700" : "bg-white border-gray-200"}`}
      data-component="spending-limits"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">
          {tpl(t.limits.title, {
            month: new Date(year, month, 1).toLocaleDateString(userLocale, { month: "long", year: "numeric" }),
          })}
        </h2>
        {!loadError && editing !== "new" && (
          <button type="button" onClick={() => openForm("new")} className={`${secondary} shrink-0`}>
            + {t.limits.addButton}
          </button>
        )}
      </div>
      {loadError ? (
        <p className="text-sm text-red-600 dark:text-red-400">{t.limits.loadFailed}</p>
      ) : (
        <p className={`text-xs ${muted}`}>
          {limits.length === 0 ? t.limits.empty : t.limits.hint}
          {limits.length > 0 && " "}
          {limits.length > 0 && importedUntil.length > 0 && tpl(t.limits.imported, { list: importedUntil.join(", ") })}
        </p>
      )}

      {editing === "new" && form}
      <ul className="mt-2">
        {progress.map(({ limit, spent, left, share }) => (
          <li key={limit.id} className="py-1.5">
            {editing !== "new" && editing?.id === limit.id ? (
              form
            ) : (
              <button
                type="button"
                onClick={() => openForm(limit)}
                title={t.limits.editButton}
                className="w-full text-left text-sm rounded-md hover:bg-gray-100 dark:hover:bg-gray-700/50"
              >
                <span className="flex justify-between gap-3">
                  <span className="font-medium truncate">{getName(limit)}</span>
                  <span className={`font-semibold shrink-0 ${left < 0 ? "text-red-600 dark:text-red-400" : ""}`}>
                    {tpl(left < 0 ? t.limits.over : t.limits.left, { amount: format(Math.abs(left)) })}
                  </span>
                </span>
                <span className={`block mt-1 h-1.5 rounded-full ${isDarkMode ? "bg-gray-700" : "bg-gray-200"}`} aria-hidden="true">
                  <span
                    className={`block h-full rounded-full ${left < 0 ? "bg-red-500" : share >= 0.8 ? "bg-amber-500" : "bg-blue-500"}`}
                    style={{ width: `${Math.min(1, share) * 100}%` }}
                  />
                </span>
                <span className={`block mt-1 text-xs ${muted}`}>
                  {tpl(t.limits.used, {
                    spent: format(spent),
                    limit: format(limit.amount),
                    share: share.toLocaleString(userLocale, { style: "percent" }),
                  })}
                </span>
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
