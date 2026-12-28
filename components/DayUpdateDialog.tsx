"use client";

import type { Subscription } from "@/lib/subscriptions";
import { useI18n } from "@/lib/i18n";
import ModalBackdrop from "./modal-backdrop";

interface DayUpdateDialogProps {
  subscription: Subscription;
  targetDay: number;
  error: string | null;
  isDarkMode: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Asks before a subscription dragged to another day gets this day. */
export default function DayUpdateDialog({
  subscription,
  targetDay,
  error,
  isDarkMode,
  onConfirm,
  onCancel,
}: DayUpdateDialogProps) {
  const { t, tpl } = useI18n();

  return (
    <ModalBackdrop panelClassName="sm:max-w-md">
      <div className={`p-5 ${isDarkMode ? "bg-gray-900 text-white" : "bg-white text-gray-800"}`}>
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h2 className="text-lg font-bold">{t.calendar.dayUpdateTitle}</h2>
            <p className={`text-sm mt-1 ${isDarkMode ? "text-gray-400" : "text-gray-600"}`}>
              {tpl(t.calendar.dayUpdatePrompt, { day: targetDay })}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
            aria-label={t.calendar.dayUpdateCancel}
          >
            ✕
          </button>
        </div>

        <div className={`rounded-lg border p-4 ${isDarkMode ? "border-gray-700 bg-gray-800" : "border-gray-200 bg-gray-50"}`}>
          <div className={`text-xs uppercase tracking-wider mb-3 ${isDarkMode ? "text-gray-400" : "text-gray-600"}`}>
            {t.calendar.dayUpdateDiffLabel}
          </div>
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
            <div className="text-center">
              <div className="text-xs uppercase tracking-wider text-red-600 dark:text-red-400">{t.calendar.dayUpdateOldLabel}</div>
              <div className="mt-2 rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 font-mono text-lg text-red-700 dark:text-red-300">
                {subscription.dayOfMonth}
              </div>
            </div>
            <div className="text-center text-xl text-gray-600 dark:text-gray-400">→</div>
            <div className="text-center">
              <div className="text-xs uppercase tracking-wider text-green-800 dark:text-green-400">{t.calendar.dayUpdateNewLabel}</div>
              <div className="mt-2 rounded-md border border-green-500/30 bg-green-500/10 px-3 py-2 font-mono text-lg text-green-800 dark:text-green-300">
                {targetDay}
              </div>
            </div>
          </div>
          <p className={`mt-3 text-xs ${isDarkMode ? "text-gray-400" : "text-gray-600"}`}>
            {subscription.name}
          </p>
        </div>

        {error && (
          <p className="mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>
        )}

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 py-2 rounded-md text-sm border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
          >
            {t.calendar.dayUpdateCancel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="flex-1 py-2 rounded-md text-sm bg-blue-600 hover:bg-blue-500 text-white font-medium transition-colors"
          >
            {t.calendar.dayUpdateConfirm}
          </button>
        </div>
      </div>
    </ModalBackdrop>
  );
}
