"use client";

import { useState } from "react";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import type { BackupData } from "@/lib/backup";
import { getErrorText } from "@/lib/error-text";
import { useI18n } from "@/lib/i18n";
import ModalBackdrop from "./modal-backdrop";

interface ResetDialogProps {
  /** What will be deleted */
  entries: BackupData;
  inDemoMode: boolean;
  isDarkMode: boolean;
  backupUnavailable: boolean;
  onBackup: () => void;
  /** Deletes everything and closes the dialog. In demo mode, the page loads the example data again instead. */
  onReset: () => Promise<void>;
  onCancel: () => void;
}

export default function ResetDialog({
  entries,
  inDemoMode,
  isDarkMode,
  backupUnavailable,
  onBackup,
  onReset,
  onCancel,
}: ResetDialogProps) {
  const { t } = useI18n();
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEscapeKey(onCancel, !resetting);

  const handleConfirm = async (): Promise<void> => {
    setResetting(true);
    setError(null);
    if (inDemoMode) {
      window.location.reload();
      return;
    }
    try {
      await onReset();
    } catch (err) {
      setError(getErrorText(err, t, t.calendar.resetFailed));
      setResetting(false);
    }
  };

  const rows = [
    { label: t.calendar.resetSubscriptionsLabel, count: entries.subscriptions.length },
    { label: t.calendar.resetIncomeLabel, count: entries.incomes.length },
    { label: t.calendar.resetCreditCardsLabel, count: entries.creditCards.length },
    { label: t.overlay.purchasesLabel, count: entries.cardPurchases.length },
    { label: t.limits.listLabel, count: entries.spendingLimits.length },
    { label: t.accounts.listLabel, count: entries.accounts.length },
  ];

  return (
    <ModalBackdrop panelClassName="sm:max-w-md">
      <div className={`p-5 ${isDarkMode ? "bg-gray-900 text-white" : "bg-white text-gray-800"}`}>
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h2 className="text-lg font-bold">{t.calendar.resetTitle}</h2>
            <p className={`text-sm mt-1 ${isDarkMode ? "text-gray-400" : "text-gray-600"}`}>
              {inDemoMode ? t.calendar.resetDemoPrompt : t.calendar.resetLivePrompt}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
            aria-label={t.calendar.resetCancel}
          >
            ✕
          </button>
        </div>

        <div className={`rounded-lg border p-4 ${isDarkMode ? "border-gray-700 bg-gray-800" : "border-gray-200 bg-gray-50"}`}>
          <div className="space-y-2 text-sm">
            {rows.map(({ label, count }) => (
              <div key={label} className="flex items-center justify-between gap-3">
                <span className={isDarkMode ? "text-gray-300" : "text-gray-600"}>{label}</span>
                <span className="font-mono">{count} → 0</span>
              </div>
            ))}
          </div>
        </div>

        {!inDemoMode && (
          <button
            type="button"
            onClick={onBackup}
            disabled={backupUnavailable || resetting}
            title={backupUnavailable ? t.nav.backupUnavailable : undefined}
            className="mt-3 w-full py-2 rounded-md text-sm border border-blue-600 text-blue-700 dark:text-blue-300 hover:bg-blue-900/30 transition-colors disabled:opacity-50"
          >
            💾 {t.calendar.resetBackupFirst}
          </button>
        )}

        {error && (
          <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>
        )}

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 py-2 rounded-md text-sm border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
            disabled={resetting}
          >
            {t.calendar.resetCancel}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="flex-1 py-2 rounded-md text-sm bg-red-600 hover:bg-red-500 text-white font-medium transition-colors disabled:opacity-50"
            disabled={backupUnavailable || resetting}
            title={backupUnavailable ? t.nav.resetUnavailable : undefined}
          >
            {resetting ? t.calendar.resettingLabel : t.calendar.resetConfirm}
          </button>
        </div>
      </div>
    </ModalBackdrop>
  );
}
