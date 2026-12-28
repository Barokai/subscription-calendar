"use client";

import React, { useState } from "react";
import type { AccountMonth } from "@/lib/accounts";
import { useI18n } from "@/lib/i18n";
import { formatAmount } from "@/lib/format-amount";

interface AccountChartProps {
  /** Today first, then the end of each month */
  points: (Pick<AccountMonth, "available" | "total"> & { label: string })[];
  userLocale: string;
}

const STEPS = [1, 2, 2.5, 5, 10];

/** Round step, so that at most five lines cover the range. */
function getTicks(min: number, max: number): number[] {
  const rough = Math.max(max - min, 1) / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = STEPS.find((s) => s * power >= rough)! * power;
  const first = Math.floor(min / step);
  const count = Math.ceil(max / step) - first;
  return Array.from({ length: Math.max(count, 1) + 1 }, (_, i) => (first + i) * step);
}

/** Lines for what is available and what there is in all accounts, over the months of the cash flow. */
export default function AccountChart({ points, userLocale }: AccountChartProps) {
  const { t, tpl } = useI18n();
  const [hovered, setHovered] = useState<number | null>(null);

  const values = points.flatMap((point) => [point.available, point.total]);
  const ticks = getTicks(Math.min(0, ...values), Math.max(0, ...values));
  const [low, high] = [ticks[0], ticks[ticks.length - 1]];
  const x = (index: number) => (index / (points.length - 1)) * 100;
  const y = (value: number) => (1 - (value - low) / (high - low)) * 100;
  const format = (value: number) =>
    formatAmount(value, userLocale, "EUR", { maximumFractionDigits: 0 });

  const series = [
    { key: "total", label: t.accounts.total, stroke: "stroke-[#f47230] dark:stroke-[#e76624]", fill: "bg-[#f47230] dark:bg-[#e76624]" },
    { key: "available", label: t.accounts.availableTotal, stroke: "stroke-[#6a4ce2] dark:stroke-[#9887ef]", fill: "bg-[#6a4ce2] dark:bg-[#9887ef]" },
  ] as const;
  // Without tied up money both lines are the same
  const shown = points.some((point) => Math.abs(point.total - point.available) >= 0.01) ? series : series.slice(0, 1);
  const last = points[points.length - 1];
  const muted = "text-gray-600 dark:text-gray-400";

  const choosePoint = (event: React.PointerEvent<HTMLDivElement>) => {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const index = Math.round(((event.clientX - left) / width) * (points.length - 1));
    setHovered(Math.min(points.length - 1, Math.max(0, index)));
  };

  return (
    <div className="px-4 pt-4" data-component="account-chart">
      <h3 className="text-sm font-semibold">{t.accounts.chartTitle}</h3>
      <ul className="mt-1 mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {shown.map(({ key, label, fill }) => (
          <li key={key} className="flex items-center gap-1.5">
            <span className={`inline-block w-4 h-0.5 ${fill}`} aria-hidden="true" />
            {tpl(t.accounts.chartLegend, { name: label, amount: format(last[key]), month: last.label })}
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <div className={`relative w-16 h-40 text-[11px] ${muted}`} aria-hidden="true">
          {ticks.map((tick) => (
            <span key={tick} className="absolute right-0 -translate-y-1/2 whitespace-nowrap" style={{ top: `${y(tick)}%` }}>
              {format(tick)}
            </span>
          ))}
        </div>
        <div
          className="relative flex-1 h-40 mr-2 touch-pan-y"
          onPointerMove={choosePoint}
          onPointerDown={choosePoint}
          onPointerLeave={() => setHovered(null)}
        >
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full overflow-visible"
            role="img"
            aria-label={t.accounts.chartTitle}
          >
            {ticks.map((tick) => (
              <line
                key={tick}
                x1="0" x2="100" y1={y(tick)} y2={y(tick)}
                vectorEffect="non-scaling-stroke"
                className={tick === 0 ? "stroke-gray-400 dark:stroke-gray-500" : "stroke-gray-200 dark:stroke-gray-700"}
              />
            ))}
            {hovered !== null && (
              <line
                x1={x(hovered)} x2={x(hovered)} y1="0" y2="100"
                vectorEffect="non-scaling-stroke"
                className="stroke-gray-400 dark:stroke-gray-500"
              />
            )}
            {shown.map(({ key, stroke }) => (
              <polyline
                key={key}
                points={points.map((point, i) => `${x(i)},${y(point[key])}`).join(" ")}
                fill="none"
                strokeWidth="2"
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
                className={stroke}
              />
            ))}
          </svg>
          {shown.map(({ key, fill }) => {
            const index = hovered ?? points.length - 1;
            return (
              <span
                key={key}
                className={`absolute w-2 h-2 -ml-1 -mt-1 rounded-full ring-2 ring-white dark:ring-gray-800 ${fill}`}
                style={{ left: `${x(index)}%`, top: `${y(points[index][key])}%` }}
                aria-hidden="true"
              />
            );
          })}
          {hovered !== null && (
            <div
              className="pointer-events-none absolute top-0 z-10 rounded-md border px-2 py-1.5 text-xs shadow-lg whitespace-nowrap bg-white border-gray-300 text-gray-900 dark:bg-gray-900 dark:border-gray-600 dark:text-white"
              style={hovered > (points.length - 1) / 2 ? { right: `calc(${100 - x(hovered)}% + 10px)` } : { left: `calc(${x(hovered)}% + 10px)` }}
            >
              <div className="font-semibold">{points[hovered].label}</div>
              {shown.map(({ key, label, fill }) => (
                <div key={key} className="flex items-center gap-1.5">
                  <span className={`inline-block w-3 h-0.5 ${fill}`} />
                  <span className="mr-2">{label}</span>
                  <span className="ml-auto font-semibold">{format(points[hovered][key])}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className={`ml-18 mr-2 mt-1.5 flex justify-between text-[11px] ${muted}`} aria-hidden="true">
        {[0, Math.floor(points.length / 2), points.length - 1].map((i) => <span key={i}>{points[i].label}</span>)}
      </div>
      <p className={`mt-1 text-xs ${muted}`}>{t.accounts.chartNote}</p>
    </div>
  );
}
