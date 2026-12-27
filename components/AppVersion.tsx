"use client";

import { useCallback, useState } from "react";
import { APP_VERSION } from "@/lib/app-update";
import { useI18n } from "@/lib/i18n";
import { lazy } from "./lazy";

const ChangelogDialog = lazy(() => import("./ChangelogDialog"));

/** Version at the bottom of the page; opens the changelog. */
export default function AppVersion({ isDarkMode }: { isDarkMode: boolean }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        title={t.version.showChangelog}
        className={`text-xs hover:underline ${isDarkMode ? "text-gray-400" : "text-gray-600"}`}
      >
        {t.version.appName} v{APP_VERSION}
      </button>
      {open && <ChangelogDialog isDarkMode={isDarkMode} onClose={close} />}
    </>
  );
}
