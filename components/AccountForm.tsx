"use client";

import React, { useState } from "react";
import {
  ACCOUNT_KINDS,
  getEntryKey,
  guessAccountKind,
  isBankOrCash,
  isValidAccountInput,
  suggestEntryNames,
  type Account,
  type AccountInput,
  type AccountKind,
} from "@/lib/accounts";
import { useI18n } from "@/lib/i18n";
import type { Subscription } from "@/lib/subscriptions";

interface AccountFormProps {
  /** Null for a new account */
  account: Account | null;
  otherAccounts: Account[];
  /** Entries that can be paid into an account */
  entries: Subscription[];
  todayIso: string;
  isDarkMode: boolean;
  /** May throw if the browser refuses to save */
  onSave: (input: AccountInput) => void;
  onRemove?: () => void;
  onCancel: () => void;
}

export default function AccountForm({
  account,
  otherAccounts,
  entries,
  todayIso,
  isDarkMode,
  onSave,
  onRemove,
  onCancel,
}: AccountFormProps) {
  const { t } = useI18n();
  const [name, setName] = useState(account?.name ?? "");
  const [kind, setKind] = useState<AccountKind>(account?.kind ?? "savings");
  const [amount, setAmount] = useState(account ? String(account.amount) : "");
  // Null until chosen: a new amount is from today
  const [chosenDate, setChosenDate] = useState<string | null>(null);
  const [available, setAvailable] = useState(account?.available ?? false);
  const [rate, setRate] = useState(account?.yearlyRate ? String(account.yearlyRate) : "");
  const [entryNames, setEntryNames] = useState<string[]>(
    () => account?.entryNames ?? suggestEntryNames("savings", entries, otherAccounts)
  );
  const [error, setError] = useState<string | null>(null);

  const amountChanged = !account || parseFloat(amount) !== account.amount;
  const updatedOn = chosenDate ?? (amountChanged ? todayIso : account.updatedOn);
  const receivesPayments = !isBankOrCash(kind);

  const taken = new Set(otherAccounts.flatMap((other) => other.entryNames));
  const free = entries.filter((entry) => !taken.has(getEntryKey(entry.name)));
  const isLikely = (entry: Subscription) =>
    guessAccountKind(entry) !== null || (account?.entryNames.includes(getEntryKey(entry.name)) ?? false);
  const likely = free.filter(isLikely);
  const unlikely = free.filter((entry) => !isLikely(entry));

  const changeKind = (next: AccountKind) => {
    setKind(next);
    setAvailable(isBankOrCash(next));
    if (!account) {
      setEntryNames(suggestEntryNames(next, entries, otherAccounts));
    }
  };

  const run = (action: () => void) => {
    try {
      action();
    } catch {
      setError(t.accounts.saveFailed);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const input = {
      name: name.trim() || t.accounts.kinds[kind],
      kind,
      amount: Math.round(parseFloat(amount) * 100) / 100,
      updatedOn,
      available: !receivesPayments || available,
      yearlyRate: receivesPayments ? parseFloat(rate) || 0 : 0,
      entryNames: receivesPayments ? entryNames : [],
    };
    if (updatedOn > todayIso) {
      setError(t.accounts.errorDate);
    } else if (!isValidAccountInput(input)) {
      setError(t.accounts.errorInput);
    } else {
      run(() => onSave(input));
    }
  };

  const muted = "text-gray-600 dark:text-gray-400";
  const inputCls = `w-full px-3 py-2 rounded-md border text-sm ${
    isDarkMode ? "bg-gray-700 border-gray-600 text-white" : "bg-white border-gray-300 text-gray-900"
  }`;
  const labelCls = "block text-sm font-medium mb-1";

  const renderEntry = (entry: Subscription) => {
    const key = getEntryKey(entry.name);
    return (
      <label key={entry.id} className="flex items-center gap-2 py-0.5 text-sm">
        <input
          type="checkbox"
          checked={entryNames.includes(key)}
          onChange={(e) =>
            setEntryNames((names) => (e.target.checked ? [...names, key] : names.filter((other) => other !== key)))
          }
        />
        {entry.name}
      </label>
    );
  };

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className={`mt-3 rounded-md border p-3 space-y-3 ${isDarkMode ? "border-gray-600" : "border-gray-300"}`}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="account-kind" className={labelCls}>{t.accounts.kindLabel}</label>
          <select
            id="account-kind"
            autoFocus={!account}
            className={inputCls}
            value={kind}
            onChange={(e) => changeKind(e.target.value as AccountKind)}
          >
            {ACCOUNT_KINDS.map((option) => <option key={option} value={option}>{t.accounts.kinds[option]}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="account-name" className={labelCls}>{t.accounts.nameLabel}</label>
          <input
            id="account-name"
            className={inputCls}
            value={name}
            placeholder={t.accounts.kinds[kind]}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="account-amount" className={labelCls}>{t.accounts.amountLabel}</label>
          <input
            id="account-amount"
            type="number"
            step="0.01"
            autoFocus={!!account}
            className={inputCls}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="account-date" className={labelCls}>{t.accounts.dateLabel}</label>
          <input
            id="account-date"
            type="date"
            max={todayIso}
            className={inputCls}
            value={updatedOn}
            onChange={(e) => setChosenDate(e.target.value)}
          />
        </div>
      </div>

      {kind === "bank" && <p className={`text-xs ${muted}`}>{t.accounts.bankHint}</p>}

      {receivesPayments && (
        <>
          <fieldset>
            <legend className={labelCls}>{t.accounts.entriesLabel}</legend>
            {likely.length === 0 && <p className={`text-xs ${muted}`}>{t.accounts.noEntries}</p>}
            {likely.map(renderEntry)}
            {unlikely.length > 0 && (
              <details className="mt-1">
                <summary className={`cursor-pointer text-xs ${muted}`}>{t.accounts.otherEntries}</summary>
                <div className="mt-1 grid grid-cols-1 sm:grid-cols-2 gap-x-3">{unlikely.map(renderEntry)}</div>
              </details>
            )}
          </fieldset>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={available} onChange={(e) => setAvailable(e.target.checked)} />
            {t.accounts.availableLabel}
          </label>
          <div className="sm:w-1/2 sm:pr-1.5">
            <label htmlFor="account-rate" className={labelCls}>{t.accounts.rateLabel}</label>
            <input
              id="account-rate"
              type="number"
              step="0.01"
              className={inputCls}
              value={rate}
              placeholder="0"
              onChange={(e) => setRate(e.target.value)}
            />
            <p className={`mt-1 text-xs ${muted}`}>{t.accounts.rateHint}</p>
          </div>
        </>
      )}

      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="px-3 py-1.5 rounded-md text-sm bg-blue-600 hover:bg-blue-500 text-white font-medium">
          {t.accounts.saveButton}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="px-3 py-1.5 rounded-md border text-sm border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700"
        >
          {t.accounts.cancelButton}
        </button>
        {onRemove && (
          <button
            type="button"
            onClick={() => run(onRemove)}
            className="ml-auto px-3 py-1.5 rounded-md border text-sm border-red-300 dark:border-red-700 text-red-700 dark:text-red-400"
          >
            {t.accounts.removeButton}
          </button>
        )}
      </div>
    </form>
  );
}
