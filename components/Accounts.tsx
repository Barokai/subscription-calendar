"use client";

import React, { useState } from "react";
import { formatIsoDate } from "@/lib/dates";
import { getAccountTotals, getEntryKey, getRunningEntries, type Account, type AccountInput } from "@/lib/accounts";
import { useI18n } from "@/lib/i18n";
import { ROW_STYLE } from "@/lib/row-style";
import type { Subscription } from "@/lib/subscriptions";
import AccountForm from "./AccountForm";
import AccountSetup from "./AccountSetup";

interface AccountsProps {
  accounts: Account[];
  /** Balance today by account id */
  balances: Record<string, number>;
  /** The setup was declined */
  skipped: boolean;
  subscriptions: Subscription[];
  todayIso: string;
  isDarkMode: boolean;
  userLocale: string;
  onAdd: (inputs: AccountInput[]) => void;
  onUpdate: (id: string, input: AccountInput) => void;
  onRemove: (id: string) => void;
  onSkip: (skipped: boolean) => void;
  onLoadBackup?: () => void;
}

/** Bank accounts, cash and savings with their balance today, kept in this browser only. */
export default function Accounts({
  accounts,
  balances,
  skipped,
  subscriptions,
  todayIso,
  isDarkMode,
  userLocale,
  onAdd,
  onUpdate,
  onRemove,
  onSkip,
  onLoadBackup,
}: AccountsProps) {
  const { t, tpl } = useI18n();
  // Id of the account in the form, or "new"
  const [editing, setEditing] = useState<string | null>(null);

  const entries = getRunningEntries(subscriptions, todayIso);
  const totals = getAccountTotals(accounts, balances);
  const format = (value: number) => value.toLocaleString(userLocale, { style: "currency", currency: "EUR" });
  const formatDay = (iso: string) =>
    formatIsoDate(iso, userLocale, { day: "numeric", month: "short", year: "numeric" });
  const muted = "text-gray-600 dark:text-gray-400";
  const secondary = "px-3 py-1.5 rounded-md border text-sm border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700 shrink-0";
  const formProps = { entries, todayIso, isDarkMode, onCancel: () => setEditing(null) };

  const describe = (account: Account): string => {
    const names = entries
      .filter((entry) => account.entryNames.includes(getEntryKey(entry.name)))
      .map((entry) => entry.name);
    return [
      tpl(t.accounts.asOf, { amount: format(account.amount), date: formatDay(account.updatedOn) }),
      ...(account.available ? [] : [t.accounts.tiedUp]),
      ...(account.yearlyRate ? [tpl(t.accounts.rate, { rate: account.yearlyRate.toLocaleString(userLocale) })] : []),
      ...(names.length > 0 ? [tpl(t.accounts.paidInBy, { names: names.join(", ") })] : []),
    ].join(" · ");
  };

  const showSetup = accounts.length === 0 && !skipped;
  return (
    <section
      className={`rounded-lg border p-4 ${isDarkMode ? "bg-gray-800 border-gray-700" : "bg-white border-gray-200"}`}
      data-component="accounts"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">{t.accounts.title}</h2>
        {accounts.length > 0 && editing !== "new" && (
          <button type="button" onClick={() => setEditing("new")} className={secondary}>+ {t.accounts.addButton}</button>
        )}
        {accounts.length === 0 && skipped && (
          <button type="button" onClick={() => onSkip(false)} className={secondary}>{t.accounts.setupButton}</button>
        )}
      </div>
      <p className={`text-xs ${muted}`}>{t.accounts.storageNote}</p>

      {showSetup && (
        <AccountSetup
          entries={entries}
          todayIso={todayIso}
          isDarkMode={isDarkMode}
          onSave={onAdd}
          onSkip={() => onSkip(true)}
          onLoadBackup={onLoadBackup}
        />
      )}
      {editing === "new" && (
        <AccountForm
          {...formProps}
          account={null}
          otherAccounts={accounts}
          onSave={(input) => {
            onAdd([input]);
            setEditing(null);
          }}
        />
      )}

      {accounts.length > 0 && (
        <>
          <ul className="mt-2">
            {accounts.map((account) => (
              <li key={account.id} className={`rounded ${editing === account.id ? "" : ROW_STYLE}`}>
                {editing === account.id ? (
                  <AccountForm
                    {...formProps}
                    account={account}
                    otherAccounts={accounts.filter((other) => other.id !== account.id)}
                    onSave={(input) => {
                      onUpdate(account.id, input);
                      setEditing(null);
                    }}
                    onRemove={() => {
                      onRemove(account.id);
                      setEditing(null);
                    }}
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => setEditing(account.id)}
                    title={t.accounts.editButton}
                    className="w-full px-2 py-1.5 text-left text-sm"
                  >
                    <span className="flex justify-between gap-3">
                      <span className="font-medium truncate">{account.name}</span>
                      <span className={`font-semibold shrink-0 ${balances[account.id] < 0 ? "text-red-600 dark:text-red-400" : ""}`}>
                        {/* Calculated since the amount was entered */}
                        {Math.abs(balances[account.id] - account.amount) >= 0.01 && <span title={t.accounts.calculated}>≈ </span>}
                        {format(balances[account.id])}
                      </span>
                    </span>
                    <span className={`block text-xs ${muted}`}>{describe(account)}</span>
                  </button>
                )}
              </li>
            ))}
          </ul>
          <dl className={`mt-2 border-t px-2 pt-2 text-sm space-y-1 ${isDarkMode ? "border-gray-700" : "border-gray-200"}`}>
            <div className="flex justify-between gap-3">
              <dt>{t.accounts.availableTotal}</dt>
              <dd className="font-semibold">{format(totals.available)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt>{t.accounts.total}</dt>
              <dd className="font-semibold">{format(totals.total)}</dd>
            </div>
          </dl>
        </>
      )}
    </section>
  );
}
