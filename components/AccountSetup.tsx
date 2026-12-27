"use client";

import React, { useState } from "react";
import {
  ACCOUNT_KINDS,
  getEntryKey,
  isBankOrCash,
  isValidAccountInput,
  suggestEntryNames,
  type AccountInput,
  type AccountKind,
} from "@/lib/accounts";
import { useI18n } from "@/lib/i18n";
import type { Subscription } from "@/lib/subscriptions";

interface AccountSetupProps {
  entries: Subscription[];
  todayIso: string;
  isDarkMode: boolean;
  /** May throw if the browser refuses to save */
  onSave: (inputs: AccountInput[]) => void;
  onSkip: () => void;
  onLoadBackup?: () => void;
}

/** Asks for the current amounts, one per kind of account; everything else can be changed later. */
export default function AccountSetup({ entries, todayIso, isDarkMode, onSave, onSkip, onLoadBackup }: AccountSetupProps) {
  const { t, tpl } = useI18n();
  const [amounts, setAmounts] = useState<Partial<Record<AccountKind, string>>>({});
  const [error, setError] = useState<string | null>(null);

  const suggestions = ACCOUNT_KINDS.map((kind) => {
    const entryNames = isBankOrCash(kind) ? [] : suggestEntryNames(kind, entries, []);
    const names = entries.filter((entry) => entryNames.includes(getEntryKey(entry.name))).map((entry) => entry.name);
    return { kind, entryNames, names };
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const inputs: AccountInput[] = suggestions
      .filter(({ kind }) => (amounts[kind] ?? "").trim() !== "")
      .map(({ kind, entryNames, names }) => ({
        name: names.length === 1 ? names[0] : t.accounts.kinds[kind],
        kind,
        amount: Math.round(parseFloat(amounts[kind]!) * 100) / 100,
        updatedOn: todayIso,
        available: isBankOrCash(kind),
        yearlyRate: 0,
        entryNames,
      }));
    if (inputs.length === 0) {
      setError(t.accounts.errorEmpty);
    } else if (!inputs.every(isValidAccountInput)) {
      setError(t.accounts.errorInput);
    } else {
      try {
        onSave(inputs);
      } catch {
        setError(t.accounts.saveFailed);
      }
    }
  };

  const muted = "text-gray-600 dark:text-gray-400";
  const secondary = "px-3 py-1.5 rounded-md border text-sm border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700";

  return (
    <form onSubmit={handleSubmit} noValidate className="mt-2 max-w-xl space-y-3">
      <p className="text-sm">{t.accounts.setupIntro}</p>
      <ul className="space-y-2">
        {suggestions.map(({ kind, names }) => (
          <li key={kind} className="flex items-center gap-3">
            <label htmlFor={`setup-${kind}`} className="flex-1 min-w-0 text-sm">
              {t.accounts.kinds[kind]}
              {names.length > 0 && (
                <span className={`block text-xs ${muted}`}>{tpl(t.accounts.paidInBy, { names: names.join(", ") })}</span>
              )}
            </label>
            <input
              id={`setup-${kind}`}
              type="number"
              step="0.01"
              placeholder="€"
              className={`w-32 px-2 py-1.5 rounded-md border text-sm text-right ${
                isDarkMode ? "bg-gray-700 border-gray-600 text-white" : "bg-white border-gray-300 text-gray-900"
              }`}
              value={amounts[kind] ?? ""}
              onChange={(e) => {
                const { value } = e.target;
                setAmounts((previous) => ({ ...previous, [kind]: value }));
              }}
            />
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="px-3 py-1.5 rounded-md text-sm bg-blue-600 hover:bg-blue-500 text-white font-medium">
          {t.accounts.saveButton}
        </button>
        <button type="button" onClick={onSkip} className={secondary}>{t.accounts.skipButton}</button>
        {onLoadBackup && (
          <button type="button" onClick={onLoadBackup} className={`${secondary} sm:ml-auto`}>
            {t.accounts.loadBackupButton}
          </button>
        )}
      </div>
    </form>
  );
}
