"use client";

import { useEffect, useState } from "react";
import { APP_VERSION, isNewer, mayReload } from "@/lib/app-update";
import { useI18n } from "@/lib/i18n";

const CHECK_EVERY_MS = 30 * 60_000;
const CHECK_PAUSE_MS = 5 * 60_000;
const TRY_RELOAD_EVERY_MS = 30_000;
const TRIED_KEY = "reloaded_for_version";

function reloadFor(version: string): void {
  sessionStorage.setItem(TRIED_KEY, version);
  window.location.reload();
}

/** Looks for a new version while the page is open, and offers to reload or does it when nobody minds. */
export default function UpdateNotice() {
  const { t } = useI18n();
  const [newVersion, setNewVersion] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState<string | null>(null);

  useEffect(() => {
    let asked = Date.now();
    let touched = Date.now();
    let edited = false;
    let found: string | null = null;

    const reloadIfUnused = () => {
      if (
        found &&
        mayReload({
          open: performance.now() / 1000,
          untouched: (Date.now() - touched) / 1000,
          edited,
          dialogOpen: document.querySelector(".fixed.inset-0") !== null,
          alreadyTried: sessionStorage.getItem(TRIED_KEY) === found,
        })
      ) {
        reloadFor(found);
      }
    };
    const check = async () => {
      if (Date.now() - asked < CHECK_PAUSE_MS) {
        return;
      }
      asked = Date.now();
      try {
        const { version } = await (await fetch("/version", { cache: "no-store" })).json();
        if (isNewer(version, APP_VERSION)) {
          found = version;
          setNewVersion(version);
          reloadIfUnused();
        }
      } catch {
        // Offline, for example: the next time.
      }
    };
    const onVisible = () => {
      if (!document.hidden) {
        void check();
      }
    };
    const onTouch = () => { touched = Date.now(); };
    const onEdit = () => { edited = true; };

    const checkTimer = setInterval(() => void check(), CHECK_EVERY_MS);
    const reloadTimer = setInterval(reloadIfUnused, TRY_RELOAD_EVERY_MS);
    const touches = ["pointerdown", "keydown", "wheel", "touchmove"] as const;
    const edits = ["input", "drop"] as const;
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onVisible);
    touches.forEach((type) => document.addEventListener(type, onTouch, { capture: true, passive: true }));
    edits.forEach((type) => document.addEventListener(type, onEdit, true));
    return () => {
      clearInterval(checkTimer);
      clearInterval(reloadTimer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onVisible);
      touches.forEach((type) => document.removeEventListener(type, onTouch, true));
      edits.forEach((type) => document.removeEventListener(type, onEdit, true));
    };
  }, []);

  if (!newVersion || newVersion === dismissed) {
    return null;
  }
  return (
    <div
      role="status"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[60] w-max max-w-[calc(100vw-2rem)] flex items-center gap-3 rounded-lg border border-gray-600 bg-gray-800 px-4 py-3 text-sm text-white shadow-2xl"
    >
      <span>{t.version.updateReady}</span>
      <button
        onClick={() => reloadFor(newVersion)}
        className="px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-500 font-medium"
      >
        {t.version.reloadButton}
      </button>
      <button onClick={() => setDismissed(newVersion)} className="text-gray-300 hover:text-white">
        {t.version.laterButton}
      </button>
    </div>
  );
}
