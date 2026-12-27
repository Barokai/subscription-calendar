"use client";

import React, { useState } from "react";
import { type CreditCard } from "@/lib/credit-cards";
import { getSubscriptionCard } from "@/lib/card-bills";
import { type EntryFilter, getListEntries, type ListEntry } from "@/lib/entry-list";
import { INCOME_CATEGORY } from "@/lib/entry-symbols";
import { normalizeCurrency } from "@/lib/exchange-rates";
import { getFrequencyLabel } from "@/lib/frequency-labels";
import { getAnnualCost } from "@/lib/insights";
import { useI18n } from "@/lib/i18n";
import type { Income } from "@/lib/incomes";
import type { Subscription } from "@/lib/subscriptions";
import { formatISODate } from "./date-utils";
import EmptyState from "./EmptyState";
import { renderSubscriptionIcon } from "./icon-utils";

interface EntryListProps {
  subscriptions: Subscription[];
  incomes: Income[];
  creditCards: CreditCard[];
  /** The incomes are loaded after the subscriptions */
  incomesLoading: boolean;
  incomesFailed: boolean;
  isDarkMode: boolean;
  userLocale: string;
  onSubscriptionClick: (subscription: Subscription, event: React.MouseEvent) => void;
  onIncomeClick: (income: Income, event: React.MouseEvent) => void;
  onAddSubscription: () => void;
  onAddIncome: () => void;
}

/** All payments and incomes, whatever month they are due in, with search and filters. */
export default function EntryList({
  subscriptions,
  incomes,
  creditCards,
  incomesLoading,
  incomesFailed,
  isDarkMode,
  userLocale,
  onSubscriptionClick,
  onIncomeClick,
  onAddSubscription,
  onAddIncome,
}: EntryListProps) {
  const { t, tpl } = useI18n();
  const [filter, setFilter] = useState<EntryFilter>({ search: "", kind: "all", status: "active", sort: "name" });
  const entries = getListEntries(subscriptions, incomes, filter, formatISODate(new Date()));

  const hasEntries = subscriptions.length > 0 || incomes.length > 0;

  const muted = isDarkMode ? "text-gray-400" : "text-gray-600";
  const border = isDarkMode ? "border-gray-700" : "border-gray-200";
  const inputCls = `px-3 py-2 rounded-md border text-sm ${
    isDarkMode ? "bg-gray-700 border-gray-600 text-white" : "bg-white border-gray-300 text-gray-900"
  }`;

  const selects = [
    {
      key: "kind",
      label: t.entryList.kindLabel,
      options: { all: t.entryList.kindAll, expense: t.nav.expenses, income: t.nav.income },
    },
    {
      key: "status",
      label: t.entryList.statusLabel,
      options: { active: t.entryList.statusActive, ended: t.entryList.statusEnded, all: t.entryList.statusAll },
    },
    {
      key: "sort",
      label: t.entryList.sortLabel,
      options: { name: t.entryList.sortName, next: t.entryList.sortNext, cost: t.entryList.sortCost },
    },
  ] as const;

  const formatDate = (iso: string) =>
    new Date(`${iso}T00:00:00`).toLocaleDateString(userLocale, { day: "numeric", month: "short", year: "numeric" });

  const formatAmount = (amount: number, currency: string) =>
    amount.toLocaleString(userLocale, { style: "currency", currency: normalizeCurrency(currency) });

  const getDescription = ({ kind, entry, nextPayment }: ListEntry): string =>
    [
      kind === "expense" && entry.category,
      entry.frequency === "once" ? t.yearlyProjection.frequencyOnce : getFrequencyLabel(t, entry.frequency),
      filter.sort === "cost" && entry.frequency !== "once" &&
        tpl(t.yearlyProjection.costPerYear, { amount: formatAmount(getAnnualCost(entry), entry.currency) }),
      kind === "expense" && getSubscriptionCard(entry, creditCards)?.name,
      nextPayment
        ? tpl(t.subscriptionDetail.nextPayment, { date: formatDate(nextPayment) })
        : tpl(t.entryList.endedOn, { date: formatDate(entry.endDate ?? entry.startDate) }),
    ]
      .filter(Boolean)
      .join(" · ");

  return (
    <section className={`rounded-lg border ${border} ${isDarkMode ? "bg-gray-800" : "bg-white"}`}>
      <div className={`p-3 border-b ${border} space-y-2`}>
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h2 className="text-lg font-semibold">
            {t.entryList.title} <span className={`text-sm font-normal ${muted}`}>{entries.length}</span>
          </h2>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onAddSubscription}
              className="px-3 py-1.5 rounded-md text-sm bg-blue-600 hover:bg-blue-500 text-white font-medium"
            >
              + {t.entryList.addExpense}
            </button>
            <button
              type="button"
              onClick={onAddIncome}
              className="px-3 py-1.5 rounded-md text-sm bg-green-700 hover:bg-green-600 text-white font-medium"
            >
              + {t.nav.income}
            </button>
          </div>
        </div>
        {hasEntries && (
          <>
            <input
              type="search"
              className={`w-full ${inputCls}`}
              placeholder={t.entryList.searchPlaceholder}
              aria-label={t.entryList.searchPlaceholder}
              value={filter.search}
              onChange={(e) => setFilter({ ...filter, search: e.target.value })}
            />
            <div className="grid grid-cols-3 gap-2">
              {selects.map(({ key, label, options }) => (
                <select
                  key={key}
                  aria-label={label}
                  title={label}
                  className={`min-w-0 !px-2 ${inputCls}`}
                  value={filter[key]}
                  onChange={(e) => setFilter({ ...filter, [key]: e.target.value })}
                >
                  {Object.entries(options).map(([value, text]) => (
                    <option key={value} value={value}>{text}</option>
                  ))}
                </select>
              ))}
            </div>
          </>
        )}
      </div>

      {incomesFailed && <p role="alert" className="px-4 pt-4 text-sm text-red-600 dark:text-red-400">{t.entryList.notLoaded}</p>}
      {entries.length === 0 ? (
        <div className="p-4">
          {hasEntries ? (
            <EmptyState
              title={t.entryList.noMatch}
              text={t.entryList.noMatchText}
              actions={[{
                label: t.entryList.showAll,
                onClick: () => setFilter({ ...filter, search: "", kind: "all", status: "all" }),
              }]}
            />
          ) : incomesLoading ? (
            <p role="status" className={`text-sm ${muted}`}>{t.loadingScreen.page}</p>
          ) : (
            !incomesFailed && <EmptyState title={t.emptyState.entriesTitle} text={t.emptyState.entriesText} />
          )}
        </div>
      ) : (
        <ul className={`divide-y ${isDarkMode ? "divide-gray-700" : "divide-gray-200"}`}>
          {entries.map((item) => (
            <li key={item.entry.id}>
              <button
                type="button"
                // Clicks on entries must not count as clicks outside the details
                data-subscription-icon="true"
                onClick={(event) =>
                  item.kind === "expense" ? onSubscriptionClick(item.entry, event) : onIncomeClick(item.entry, event)
                }
                className={`w-full px-3 py-2.5 flex items-center gap-3 text-left ${
                  isDarkMode ? "hover:bg-gray-700" : "hover:bg-gray-50"
                } ${item.nextPayment ? "" : "opacity-70"}`}
              >
                <span className="w-8 h-8 flex-shrink-0">
                  {item.kind === "expense"
                    ? renderSubscriptionIcon(item.entry.name, item.entry.color, "w-full h-full", item.entry.category)
                    : renderSubscriptionIcon(item.entry.name, null, "w-full h-full", INCOME_CATEGORY)}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-medium truncate">{item.entry.name}</span>
                  <span className={`block text-xs ${muted}`}>{getDescription(item)}</span>
                </span>
                <span
                  className={`flex-shrink-0 text-sm font-semibold ${
                    item.kind === "expense" ? "" : isDarkMode ? "text-green-400" : "text-green-800"
                  }`}
                >
                  {item.kind === "income" && "+"}
                  {formatAmount(item.entry.amount, item.entry.currency)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
