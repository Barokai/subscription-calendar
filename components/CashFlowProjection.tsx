"use client";

import React, { useState, useMemo } from "react";
import { getAccountMonths, getAccountTotals, type Account } from "@/lib/accounts";
import { Subscription } from "@/lib/subscriptions";
import { Income } from "@/lib/incomes";
import { CreditCard } from "@/lib/credit-cards";
import { CardPurchase } from "@/lib/card-purchases";
import { type CashFlowMonth, getCardSpending, getCashFlow } from "@/lib/cash-flow";
import { formatISODate } from "./date-utils";
import { useI18n } from "@/lib/i18n";
import AccountChart from "./AccountChart";

interface CashFlowProjectionProps {
  subscriptions: Subscription[];
  incomes: Income[];
  creditCards: CreditCard[];
  purchases: CardPurchase[];
  accounts: Account[];
  /** Balance today by account id */
  balances: Record<string, number>;
  isDarkMode: boolean;
  userLocale: string;
}

type MonthRow = CashFlowMonth & { label: string };

function getMonthLabel(isoMonth: string, locale: string): string {
  return new Date(`${isoMonth}-01T00:00:00`).toLocaleString(locale, { month: "short", year: "numeric" });
}

const CashFlowProjection: React.FC<CashFlowProjectionProps> = ({
  subscriptions,
  incomes,
  creditCards,
  purchases,
  accounts,
  balances,
  isDarkMode,
  userLocale,
}) => {
  const { t, tpl } = useI18n();
  // Only asked for without a bank account
  const [typedBalance, setTypedBalance] = useState<number>(0);
  const bankAccounts = accounts.filter((account) => account.kind === "bank");
  const hasBank = bankAccounts.length > 0;
  const startBalance = hasBank ? getAccountTotals(bankAccounts, balances).total : typedBalance;
  const todayIso = formatISODate(new Date());
  const [startBalanceInput, setStartBalanceInput] = useState<string>("0");

  // Expected card purchases per month as typed, by card id; the average applies until then.
  const [spendingInputs, setSpendingInputs] = useState<Record<string, string>>({});

  const cardSpending = useMemo(
    () => creditCards.map((card) => ({ card, spending: getCardSpending(purchases, card.id) })),
    [creditCards, purchases]
  );

  const months: MonthRow[] = useMemo(
    () =>
      getCashFlow({
        subscriptions,
        incomes,
        creditCards,
        purchases,
        spendingPerMonth: Object.fromEntries(
          cardSpending.map(({ card, spending }) => {
            const typed = spendingInputs[card.id];
            const amount = typed === undefined ? spending?.average : parseFloat(typed);
            return [card.id, Math.max(0, amount || 0)];
          })
        ),
        startBalance,
        todayIso,
      }).map((month) => ({ ...month, label: getMonthLabel(month.isoMonth, userLocale) })),
    [subscriptions, incomes, creditCards, purchases, cardSpending, spendingInputs, startBalance, todayIso, userLocale]
  );

  const accountMonths = useMemo(
    () => getAccountMonths(accounts, balances, subscriptions, months, todayIso),
    [accounts, balances, subscriptions, months, todayIso]
  );
  const otherAccounts = accounts.filter((account) => account.kind !== "bank");
  const hasOthers = otherAccounts.length > 0;
  const othersToday = getAccountTotals(otherAccounts, balances);
  const chartPoints = [
    { label: t.accounts.today, available: startBalance + othersToday.available, total: startBalance + othersToday.total },
    ...accountMonths.map((month, i) => ({ ...month, label: months[i].label })),
  ];

  const firstNegativeMonth = months.find((m) => m.runningBalance < 0);

  const formatCurrency = (amount: number) =>
    amount.toLocaleString(userLocale, { style: "currency", currency: "EUR" });
  const formatRounded = (amount: number) =>
    amount.toLocaleString(userLocale, { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

  const bg = isDarkMode ? "bg-gray-800 text-white" : "bg-white text-gray-800";
  const headerBg = isDarkMode ? "bg-gray-800" : "bg-gray-50";
  const borderCls = isDarkMode ? "border-gray-700" : "border-gray-200";

  const maxExpense = Math.max(...months.map((m) => m.expenseTotal), 1);
  const maxIncome = Math.max(...months.map((m) => m.incomeTotal), 1);
  const barMax = Math.max(maxExpense, maxIncome);

  return (
    <div className={`rounded-xl border ${borderCls} ${bg}`}>
      {/* Header */}
      <div className={`px-4 py-3 border-b ${borderCls} ${headerBg} rounded-t-xl`}>
        <h2 className="text-base font-semibold mb-2">{t.cashFlow.title}</h2>
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            {hasBank && (
              <span className="text-sm text-gray-600 dark:text-gray-400">
                {t.cashFlow.startBalanceLabel}: <strong>{formatCurrency(startBalance)}</strong>
              </span>
            )}
            {!hasBank && (<>
            <label htmlFor="cash-flow-start-balance" className="text-sm text-gray-600 dark:text-gray-400">
              {t.cashFlow.startBalanceLabel}:
            </label>
            <input
              id="cash-flow-start-balance"
              type="number"
              step="0.01"
              className={`w-32 px-2 py-1 rounded-md border text-sm ${
                isDarkMode
                  ? "bg-gray-700 border-gray-600 text-white"
                  : "bg-white border-gray-300 text-gray-900"
              }`}
              value={startBalanceInput}
              placeholder={t.cashFlow.startBalancePlaceholder}
              onChange={(e) => {
                setStartBalanceInput(e.target.value);
                setTypedBalance(parseFloat(e.target.value) || 0);
              }}
            />
            </>)}
          </div>
          <span className="text-xs text-gray-600 dark:text-gray-400 italic">{hasBank ? t.cashFlow.startBalanceFromAccounts : t.cashFlow.startBalanceNote}</span>
        </div>
        {creditCards.length > 0 && (
          <div className="mt-3 space-y-2">
            <p className="text-sm text-gray-600 dark:text-gray-400">{t.cashFlow.spendingTitle}</p>
            {cardSpending.map(({ card, spending }) => {
              const suggestions = [
                { amount: spending?.average ?? null, text: t.cashFlow.spendingAverage },
                { amount: spending?.typical ?? null, text: t.cashFlow.spendingTypical },
              ];
              return (
                <div key={card.id} className="flex items-center gap-x-3 gap-y-1 flex-wrap text-sm">
                  <label htmlFor={`spending-${card.id}`} className="w-36 truncate" title={card.name}>
                    💳 {card.name}
                  </label>
                  <input
                    id={`spending-${card.id}`}
                    type="number"
                    min="0"
                    step="10"
                    className={`w-24 px-2 py-1 rounded-md border text-sm ${
                      isDarkMode ? "bg-gray-700 border-gray-600 text-white" : "bg-white border-gray-300 text-gray-900"
                    }`}
                    value={spendingInputs[card.id] ?? String(Math.round(spending?.average ?? 0))}
                    onChange={(e) => {
                      const { value } = e.target;
                      setSpendingInputs((prev) => ({ ...prev, [card.id]: value }));
                    }}
                  />
                  {spending ? (
                    suggestions.map(
                      ({ amount, text }) =>
                        amount !== null && (
                          <button
                            key={text}
                            type="button"
                            onClick={() =>
                              setSpendingInputs((prev) => ({ ...prev, [card.id]: String(Math.round(amount)) }))
                            }
                            className={`text-xs underline decoration-dotted underline-offset-2 ${
                              isDarkMode ? "text-gray-400 hover:text-white" : "text-gray-600 hover:text-black"
                            }`}
                          >
                            {tpl(text, { amount: formatRounded(amount) })}
                          </button>
                        )
                    )
                  ) : (
                    <span className="text-xs text-gray-600 dark:text-gray-400">{t.cashFlow.spendingUnknown}</span>
                  )}
                </div>
              );
            })}
            <p className="text-xs text-gray-600 dark:text-gray-400">{t.cashFlow.cardNote}</p>
          </div>
        )}
      </div>

      {/* Warning */}
      {firstNegativeMonth && (
        <div className="mx-4 mt-3 px-3 py-2 rounded-lg bg-red-50 dark:bg-red-900/40 border border-red-300 dark:border-red-700 text-sm text-red-800 dark:text-red-300">
          ⚠ {tpl(t.cashFlow.negativeWarning, { month: firstNegativeMonth.label })}
        </div>
      )}

      {hasOthers && <AccountChart points={chartPoints} userLocale={userLocale} />}

      {/* Bar chart */}
      <div className="px-4 py-4 overflow-x-auto">
        <div className="flex items-end gap-1 h-28 min-w-[500px]">
          {months.map((m) => {
            const incomeH = Math.round((m.incomeTotal / barMax) * 96);
            const expenseH = Math.round((m.expenseTotal / barMax) * 96);
            const isNegative = m.runningBalance < 0;
            return (
              <div
                key={m.isoMonth}
                className="flex-1 flex flex-col items-center gap-0.5"
                title={[
                  m.label,
                  `${t.cashFlow.incomeTotalHeader}: ${formatCurrency(m.incomeTotal)}`,
                  `${t.cashFlow.expenseTotalHeader}: ${formatCurrency(m.expenseTotal)}`,
                  `${t.cashFlow.runningBalanceHeader}: ${formatCurrency(m.runningBalance)}`,
                ].join("\n")}
              >
                <div className="flex items-end gap-0.5 h-24">
                  {m.incomeTotal > 0 && (
                    <div
                      className="w-3 rounded-t bg-green-500 opacity-80"
                      style={{ height: `${incomeH}px` }}
                    />
                  )}
                  <div
                    className={`w-3 rounded-t ${isNegative ? "bg-red-500" : "bg-blue-500"} opacity-80`}
                    style={{ height: `${expenseH}px` }}
                  />
                </div>
                <span className={`text-[9px] ${isNegative ? "text-red-700 dark:text-red-400 font-bold" : "text-gray-600 dark:text-gray-400"} whitespace-nowrap`}>
                  {m.label.split(" ")[0]}
                </span>
              </div>
            );
          })}
        </div>
        <div className="flex gap-4 mt-2 text-xs text-gray-600 dark:text-gray-400">
          <span className="flex items-center gap-1">
            <span className="inline-block w-3 h-2 bg-green-500 rounded-sm opacity-80" /> {t.cashFlow.incomeTotalHeader}
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block w-3 h-2 bg-blue-500 rounded-sm opacity-80" /> {t.cashFlow.expenseTotalHeader}
          </span>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-xs sm:text-sm">
          <thead className={`${isDarkMode ? "bg-gray-700 text-gray-300" : "bg-gray-100 text-gray-600"}`}>
            <tr>
              <th className="px-1.5 sm:px-3 py-2 text-left font-medium">{t.cashFlow.monthHeader}</th>
              <th className="px-1.5 sm:px-3 py-2 text-right font-medium text-green-800 dark:text-green-400">{t.cashFlow.incomeTotalHeader}</th>
              <th className="px-1.5 sm:px-3 py-2 text-right font-medium text-blue-700 dark:text-blue-300">{t.cashFlow.expenseTotalHeader}</th>
              <th className="hidden sm:table-cell px-3 py-2 text-right font-medium">{t.cashFlow.balanceHeader}</th>
              <th className="px-1.5 sm:px-3 py-2 text-right font-medium">{t.cashFlow.runningBalanceHeader}</th>
              {hasOthers && (
                <>
                  <th className="hidden lg:table-cell px-3 py-2 text-right font-medium">{t.accounts.availableTotal}</th>
                  <th className="hidden lg:table-cell px-3 py-2 text-right font-medium">{t.accounts.total}</th>
                </>
              )}
            </tr>
          </thead>
          <tbody className={`divide-y ${isDarkMode ? "divide-gray-700" : "divide-gray-100"}`}>
            {months.map((m, i) => {
              const isNegative = m.runningBalance < 0;
              return (
                <tr
                  key={m.isoMonth}
                  className={`${
                    isNegative
                      ? isDarkMode
                        ? "bg-red-900/20"
                        : "bg-red-50"
                      : isDarkMode
                      ? "hover:bg-gray-700"
                      : "hover:bg-gray-50"
                  } transition-colors`}
                >
                  <td className="px-1.5 sm:px-3 py-2">
                    {m.label}
                    {i === 0 && <div className="text-[10px] sm:text-xs text-gray-600 dark:text-gray-400">{t.cashFlow.fromTomorrow}</div>}
                  </td>
                  <td className="px-1.5 sm:px-3 py-2 text-right text-green-800 dark:text-green-400">
                    {m.incomeTotal > 0 ? formatCurrency(m.incomeTotal) : "—"}
                  </td>
                  <td className="px-1.5 sm:px-3 py-2 text-right text-blue-700 dark:text-blue-300">
                    {formatCurrency(m.expenseTotal)}
                    {m.estimatedTotal >= 1 && (
                      <div className="text-[10px] sm:text-xs text-gray-600 dark:text-gray-400">
                        {tpl(t.cashFlow.estimatedPart, { amount: formatRounded(m.estimatedTotal) })}
                      </div>
                    )}
                  </td>
                  <td className={`hidden sm:table-cell px-3 py-2 text-right font-medium ${m.net >= 0 ? "text-green-800 dark:text-green-400" : "text-red-700 dark:text-red-400"}`}>
                    {m.net >= 0 ? "+" : ""}{formatCurrency(m.net)}
                  </td>
                  <td className={`px-1.5 sm:px-3 py-2 text-right font-semibold ${isNegative ? "text-red-700 dark:text-red-400" : ""}`}>
                    {formatCurrency(m.runningBalance)}
                  </td>
                  {hasOthers && (
                    <>
                      <td className="hidden lg:table-cell px-3 py-2 text-right">{formatCurrency(accountMonths[i].available)}</td>
                      <td className="hidden lg:table-cell px-3 py-2 text-right">{formatCurrency(accountMonths[i].total)}</td>
                    </>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default CashFlowProjection;
