"use client";

import { useEffect, useState } from "react";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { formatIsoDate } from "@/lib/dates";
import { splitTopic, type Release } from "@/lib/changelog";
import { useI18n, type Language } from "@/lib/i18n";
import ModalBackdrop from "./modal-backdrop";

export default function ChangelogDialog({ isDarkMode, onClose }: { isDarkMode: boolean; onClose: () => void }) {
  const { t, tpl, lang, userLocale } = useI18n();
  const [releases, setReleases] = useState<Record<Language, Release[]> | null>(null);
  const [failed, setFailed] = useState(false);
  useEscapeKey(onClose, true);

  useEffect(() => {
    fetch("/changelog")
      .then((response) => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        return response.json();
      })
      .then(setReleases, () => setFailed(true));
  }, []);

  const formatDate = (date: string) =>
    formatIsoDate(date, userLocale, { dateStyle: "long" });

  return (
    <ModalBackdrop onClose={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="changelog-title"
        className={`p-5 text-left ${isDarkMode ? "bg-gray-900 text-white" : "bg-white text-gray-800"}`}
      >
        <div className="flex items-center mb-4">
          <h2 id="changelog-title" className="text-lg font-bold flex-1">{t.version.changelogTitle}</h2>
          <button onClick={onClose} aria-label={t.version.closeButton} className="text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200">✕</button>
        </div>
        {failed && <p className="text-sm text-red-600 dark:text-red-400">{t.version.loadFailed}</p>}
        {!failed && !releases && <p className="text-sm text-gray-600 dark:text-gray-400">{t.version.loading}</p>}
        {releases?.[lang].map((release) => (
          <section key={release.version ?? release.date} className="mb-5">
            <h3 className="font-semibold mb-1">
              {release.version ? tpl(t.version.versionHeading, { version: release.version }) : formatDate(release.date)}
              {release.version && (
                <span className="ml-2 text-xs font-normal text-gray-600 dark:text-gray-400">{formatDate(release.date)}</span>
              )}
            </h3>
            <ul className="list-disc pl-5 space-y-1 text-sm">
              {release.changes.map((change) => {
                const { topic, rest } = splitTopic(change);
                return (
                  <li key={change}>
                    {topic && <strong>{topic} </strong>}
                    {rest}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </ModalBackdrop>
  );
}
