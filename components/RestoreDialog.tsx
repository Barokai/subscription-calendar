"use client";

import React, { useState } from "react";
import type { Account } from "@/lib/accounts";
import type { BackupData } from "@/lib/backup";
import { parseBackup, restoreBackup, RestoreError, type ParsedBackup } from "@/lib/restore";
import { getErrorText } from "@/lib/error-text";
import { useI18n } from "@/lib/i18n";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import ModalBackdrop from "./modal-backdrop";

interface RestoreDialogProps {
  /** Restoring is only possible into an empty account */
  hasEntries: boolean;
  /** Accounts in this browser */
  accountCount: number;
  isDarkMode: boolean;
  userLocale: string;
  /** May throw if the browser refuses to save */
  onLoadAccounts: (accounts: Account[]) => void;
  onRestored: () => void;
  onClose: () => void;
}

const RestoreDialog: React.FC<RestoreDialogProps> = ({
  hasEntries,
  accountCount,
  isDarkMode,
  userLocale,
  onLoadAccounts,
  onRestored,
  onClose,
}) => {
  const { t, tpl } = useI18n();
  const [backup, setBackup] = useState<ParsedBackup | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);

  useEscapeKey(onClose, !restoring);

  const describeError = (err: unknown): string => {
    const code = err instanceof RestoreError ? err.code : "failed";
    const text = tpl(t.restore.errors[code], { detail: err instanceof RestoreError ? err.detail : "" });
    return code === "failed" || code === "incomplete" ? getErrorText(err, t, text) : text;
  };

  const handleFile = async (file: File) => {
    setBackup(null);
    setError(null);
    try {
      setBackup(parseBackup(await file.text()));
    } catch (err) {
      setError(describeError(err));
    }
  };

  const handleRestore = async () => {
    if (!backup) { return; }
    setRestoring(true);
    setError(null);
    try {
      await restoreBackup(backup.data);
    } catch (err) {
      setError(describeError(err));
      setRestoring(false);
      return;
    }
    onRestored();
    if (accounts.length === 0 || loadAccounts()) {
      onClose();
    }
    setRestoring(false);
  };

  const accounts = backup?.data.accounts ?? [];
  const loadAccounts = (): boolean => {
    try {
      onLoadAccounts(accounts);
      return true;
    } catch {
      setError(t.accounts.saveFailed);
      return false;
    }
  };

  const labels: [keyof BackupData, string][] = [
    ["subscriptions", t.calendar.resetSubscriptionsLabel],
    ["incomes", t.calendar.resetIncomeLabel],
    ["creditCards", t.calendar.resetCreditCardsLabel],
    ["cardPurchases", t.overlay.purchasesLabel],
    ["spendingLimits", t.limits.listLabel],
    ["accounts", t.accounts.title],
  ];

  return (
    <ModalBackdrop panelClassName="max-w-md">
      <div
        className={`p-5 space-y-4 ${isDarkMode ? "bg-gray-900 text-white" : "bg-white text-gray-800"}`}
        data-component="restore-dialog"
      >
        <h2 className="text-lg font-bold">{t.restore.title}</h2>
        <p className="text-sm text-gray-600 dark:text-gray-400">{t.restore.instructions}</p>
        {hasEntries && <p className="text-sm text-amber-700 dark:text-amber-400">{t.restore.errors.notEmpty}</p>}

        <input
          type="file"
          accept=".json"
          aria-label={t.restore.fileLabel}
          disabled={restoring}
          className={`w-full px-2 py-1.5 rounded-md border text-sm ${
            isDarkMode ? "bg-gray-800 border-gray-600" : "bg-gray-50 border-gray-300"
          }`}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) { void handleFile(file); }
          }}
        />

        {backup && (
          <div className={`rounded-lg border p-4 space-y-2 text-sm ${isDarkMode ? "border-gray-700" : "border-gray-200"}`}>
            <p className="font-medium">
              {tpl(t.restore.backupFrom, {
                date: new Date(backup.exportedAt).toLocaleString(userLocale, { dateStyle: "medium", timeStyle: "short" }),
              })}
            </p>
            {labels.map(([key, label]) => (
              <div key={key} className="flex justify-between gap-3">
                <span>{label}</span>
                <span className="font-mono">{backup.data[key].length}</span>
              </div>
            ))}
            {accounts.length > 0 && hasEntries && <p>{t.restore.accountsOnlyHint}</p>}
            {accounts.length > 0 && accountCount > 0 && (
              <p className="text-amber-700 dark:text-amber-400">{tpl(t.restore.accountsReplaced, { count: accountCount })}</p>
            )}
          </div>
        )}

        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={restoring}
            className="flex-1 py-2 rounded-md text-sm border border-gray-300 dark:border-gray-600 disabled:opacity-50"
          >
            {t.restore.cancelButton}
          </button>
          <button
            type="button"
            onClick={hasEntries && accounts.length > 0 ? () => loadAccounts() && onClose() : handleRestore}
            disabled={!backup || (hasEntries && accounts.length === 0) || restoring}
            className="flex-1 py-2 rounded-md text-sm bg-blue-600 hover:bg-blue-500 text-white font-medium disabled:opacity-50"
          >
            {restoring ? t.restore.restoringLabel : hasEntries && accounts.length > 0 ? t.restore.accountsOnlyButton : t.restore.restoreButton}
          </button>
        </div>
      </div>
    </ModalBackdrop>
  );
};

export default RestoreDialog;
