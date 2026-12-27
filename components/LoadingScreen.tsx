"use client";

import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { useI18n } from "@/lib/i18n";

const DAYS = 31;
const FIRST_WEEKDAY = 2;
const COIN_DAY = 18;
/** Days with a payment or income, in the colors of the calendar. */
const MARKED_DAYS: Record<number, string> = {
  1: "fill-emerald-500",
  5: "fill-blue-500",
  12: "fill-violet-500",
  15: "fill-blue-500",
  23: "fill-rose-500",
  28: "fill-emerald-500",
};
const DELAY_PER_DAY = 0.045;

const days = Array.from({ length: DAYS }, (_, index) => {
  const cell = index + FIRST_WEEKDAY;
  return { day: index + 1, x: 16 + (cell % 7) * 16, y: 48 + Math.floor(cell / 7) * 16 };
});

/** When the loading screen that is still on the page started, if there is one. */
function getRunningStart(): CSSNumberish | null {
  if (typeof document === "undefined") {
    return null;
  }
  return document.querySelector("[data-loading-screen]")?.getAnimations()[0]?.startTime ?? null;
}

const subscribeToNothing = () => () => {};

/** A small calendar whose days fill in. Appears after a moment, so that a short wait does not flash. */
export default function LoadingScreen({ content }: { content: "calendar" | "page" }) {
  const { t } = useI18n();
  // The server does not know the language: no text is better than one that changes
  const inBrowser = useSyncExternalStore(subscribeToNothing, () => true, () => false);
  const screen = useRef<HTMLDivElement>(null);
  // Several places show this screen one after the other: each goes on where the one before stopped.
  const [start] = useState(getRunningStart);

  useLayoutEffect(() => {
    if (start !== null) {
      screen.current?.getAnimations({ subtree: true }).forEach((animation) => {
        animation.startTime = start;
      });
    }
  }, [start]);

  return (
    <div
      ref={screen}
      role="status"
      data-loading-screen
      className="loading-screen pointer-events-none fixed inset-x-0 top-0 flex h-dvh flex-col items-center justify-center gap-4 px-6 text-center"
    >
      <svg viewBox="0 0 140 140" className="w-36 sm:w-44" aria-hidden="true">
        <rect x="4" y="12" width="132" height="124" rx="14" className="fill-white stroke-gray-300 dark:fill-gray-800 dark:stroke-gray-700" />
        <path d="M4 38V26a14 14 0 0 1 14-14h104a14 14 0 0 1 14 14v12z" className="fill-blue-600" />
        <path d="M40 5v14M100 5v14" strokeWidth="6" strokeLinecap="round" className="stroke-blue-300" />
        {days.map(({ day, x, y }) => {
          const style = { animationDelay: `${day * DELAY_PER_DAY}s` };
          return (
            <g key={day}>
              <rect x={x} y={y} width="12" height="12" rx="3" className="fill-gray-100 dark:fill-gray-700" />
              {day === COIN_DAY ? (
                <g className="loading-day" style={style}>
                  <g className="loading-coin">
                    <circle cx={x + 6} cy={y + 6} r="9" strokeWidth="1.5" className="fill-amber-400 stroke-amber-600" />
                    <path
                      d={`M${x + 9.5} ${y + 2.8}a4.4 4.4 0 1 0 0 6.4M${x + 0.8} ${y + 4.9}h6M${x + 0.8} ${y + 7.1}h6`}
                      fill="none"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                      className="stroke-amber-900"
                    />
                  </g>
                </g>
              ) : (
                <rect
                  x={x}
                  y={y}
                  width="12"
                  height="12"
                  rx="3"
                  style={style}
                  className={`loading-day ${MARKED_DAYS[day] ?? "fill-blue-200 dark:fill-gray-500"}`}
                />
              )}
            </g>
          );
        })}
      </svg>
      <div className="min-h-16 text-sm sm:text-base">
        {inBrowser && (
          <>
            <p className="font-medium text-gray-700 dark:text-gray-200">{t.loadingScreen[content]}</p>
            <p className="loading-slow mt-1 text-gray-600 dark:text-gray-400">{t.loadingScreen.slow}</p>
          </>
        )}
      </div>
    </div>
  );
}
