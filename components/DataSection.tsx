"use client";

import React from "react";
import { useI18n } from "@/lib/i18n";

interface DataSectionProps {
  isDemo: boolean;
  isDarkMode: boolean;
  /** Something is still loading or failed to load: a backup or a reset would be incomplete */
  backupUnavailable: boolean;
  loadFailed: boolean;
  onBackup: () => void;
  onRestore: () => void;
  onReset: () => void;
}

/** Backup, restore and reset. */
export default function DataSection({
  isDemo,
  isDarkMode,
  backupUnavailable,
  loadFailed,
  onBackup,
  onRestore,
  onReset,
}: DataSectionProps) {
  const { t } = useI18n();
  const border = isDarkMode ? "border-gray-700" : "border-gray-200";
  const button = `px-3 py-2 rounded-md border text-sm font-medium transition-colors ${
    isDarkMode ? "border-gray-600 text-gray-200 hover:bg-gray-700" : "border-gray-300 text-gray-700 hover:bg-gray-100"
  }`;

  return (
    <section className={`rounded-xl border ${border} ${isDarkMode ? "bg-gray-800" : "bg-white"}`}>
      <div className={`px-4 py-3 border-b ${border}`}>
        <h2 className="text-base font-semibold">{t.dataSection.title}</h2>
        <p className={`text-xs mt-1 ${isDarkMode ? "text-gray-400" : "text-gray-600"}`}>{t.dataSection.description}</p>
      </div>
      <div className="p-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onBackup}
          disabled={backupUnavailable}
          title={backupUnavailable ? t.nav.backupUnavailable : undefined}
          className={`${button} disabled:opacity-50`}
        >
          💾 {t.nav.downloadBackup}
        </button>
        {!isDemo && (
          <button type="button" onClick={onRestore} className={button}>
            📂 {t.nav.restoreBackup}
          </button>
        )}
        <button
          type="button"
          onClick={onReset}
          disabled={backupUnavailable}
          title={backupUnavailable ? t.nav.resetUnavailable : undefined}
          className={`disabled:opacity-50 px-3 py-2 rounded-md border text-sm font-medium transition-colors ${
            isDarkMode ? "border-red-700 text-red-400 hover:bg-red-900/40" : "border-red-300 text-red-700 hover:bg-red-50"
          }`}
        >
          ↺ {isDemo ? t.nav.resetDemoData : t.nav.resetData}
        </button>
      </div>
      {loadFailed && (
        <p role="alert" className="px-4 pb-4 text-xs text-red-600 dark:text-red-400">{t.nav.backupUnavailable}</p>
      )}
    </section>
  );
}
