"use client";

import React, { useMemo } from "react";
import { Subscription } from "@/lib/subscriptions";
import { getMonthlyAmount } from "@/lib/frequency-utils";
import {
  getActiveSubscriptions,
  getAnnualCost,
  getCategoryCosts,
  getMonthlyReserve,
  getPriceIncreases,
  getUpcomingBills,
} from "@/lib/insights";
import { useI18n } from "@/lib/i18n";
import { formatISODate } from "./date-utils";

const UPCOMING_DAYS = 60;
const PRICE_CHANGE_DAYS = 365;

function addDays(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return formatISODate(date);
}

interface YearlyProjectionProps {
  subscriptions: Subscription[];
  userLocale: string;
  isDarkMode: boolean;
}

const YearlyProjection: React.FC<YearlyProjectionProps> = ({
  subscriptions,
  userLocale,
  isDarkMode,
}) => {
  const { t, tpl } = useI18n();

  const formatFrequencyLabel = (frequency: string): string => {
    switch (frequency) {
      case "once": return t.yearlyProjection.frequencyOnce;
      case "monthly": return t.subscriptionForm.frequencyMonthly;
      case "yearly": return t.subscriptionForm.frequencyYearly;
      case "quarterly": return t.subscriptionForm.frequencyQuarterly;
      case "biannually": return t.subscriptionForm.frequencyBiannually;
      case "weekly": return t.subscriptionForm.frequencyWeekly;
      case "biweekly": return t.yearlyProjection.frequencyBiweekly;
      case "daily": return t.yearlyProjection.frequencyDaily;
      default: return frequency;
    }
  };
  const fmt = (n: number) =>
    n.toLocaleString(userLocale, { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

  const fmtExact = (n: number) =>
    n.toLocaleString(userLocale, { style: "currency", currency: "EUR", minimumFractionDigits: 2 });

  const formatDate = (iso: string, year?: "numeric") =>
    new Date(`${iso}T00:00:00`).toLocaleDateString(userLocale, { day: "numeric", month: "short", year });

  const todayIso = formatISODate(new Date());
  const activeNow = useMemo(() => getActiveSubscriptions(subscriptions, todayIso), [subscriptions, todayIso]);

  const upcomingBills = getUpcomingBills(subscriptions, todayIso, addDays(UPCOMING_DAYS));
  const reserve = getMonthlyReserve(subscriptions, todayIso);
  const priceIncreases = getPriceIncreases(subscriptions, todayIso, addDays(-PRICE_CHANGE_DAYS));
  const categoryCosts = getCategoryCosts(activeNow);

  /** 12-month forward projection starting from next month */
  const monthlyProjection = useMemo(() => {
    const today = new Date();
    return Array.from({ length: 12 }, (_, i) => {
      const d = new Date(today.getFullYear(), today.getMonth() + i, 1);
      const m = d.getMonth();
      const y = d.getFullYear();
      const total = activeNow.reduce((sum, sub) => {
        return sum + getMonthlyAmount(sub, m, y);
      }, 0);
      return {
        label: d.toLocaleString(userLocale, { month: "short", year: "2-digit" }),
        total,
      };
    });
  }, [activeNow, userLocale]);

  const projectedAnnual = monthlyProjection.reduce((s, m) => s + m.total, 0);
  const maxMonthly = Math.max(...monthlyProjection.map((m) => m.total), 1);

  // Annual breakdown per subscription, sorted descending
  const breakdown = useMemo(
    () => [...activeNow].sort((a, b) => getAnnualCost(b) - getAnnualCost(a)),
    [activeNow]
  );

  const bg = isDarkMode ? "bg-gray-900" : "bg-white";
  const border = isDarkMode ? "border-gray-700" : "border-gray-200";
  const cardBg = isDarkMode ? "bg-gray-800" : "bg-gray-50";
  const muted = isDarkMode ? "text-gray-400" : "text-gray-500";
  const text = isDarkMode ? "text-white" : "text-gray-900";
  const subtext = isDarkMode ? "text-gray-300" : "text-gray-700";

  if (activeNow.length === 0) {
    return null;
  }

  return (
    <div className={`mt-6 rounded-lg overflow-hidden border ${border} ${bg}`}>
      <h2 className={`text-lg font-semibold p-4 ${cardBg} ${text}`}>
        {t.yearlyProjection.title}
      </h2>

      {/* ── 12-month bar chart ── */}
      <div className="p-4">
        <p className={`text-xs uppercase tracking-wider mb-3 ${muted}`}>
          {tpl(t.yearlyProjection.next12MonthsLabel, { total: fmt(projectedAnnual) })}
        </p>
        <div className="flex items-end gap-1 h-20">
          {monthlyProjection.map((m, i) => {
            const pct = maxMonthly > 0 ? (m.total / maxMonthly) * 100 : 0;
            const isFirst = i === 0;
            return (
              <div key={m.label} className="flex-1 flex flex-col items-center gap-0.5">
                <div className="w-full h-16 relative group flex items-end">
                  {/* tooltip */}
                  <div className="absolute bottom-full mb-1 left-1/2 -translate-x-1/2 bg-gray-900 text-white text-xs rounded px-1.5 py-0.5 whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
                    {fmtExact(m.total)}
                  </div>
                  <div
                    className={`w-full rounded-t-sm transition-all ${isFirst ? "bg-blue-500" : "bg-blue-700"}`}
                    style={{ height: `${Math.max(pct, 4)}%` }}
                  />
                </div>
                <span className={`text-[9px] leading-tight ${muted}`}>{m.label}</span>
              </div>
            );
          })}
        </div>
      </div>

      {upcomingBills.length > 0 && (
        <div className="px-4 pb-4">
          <p className={`text-xs uppercase tracking-wider mb-2 ${muted}`}>{t.yearlyProjection.upcomingBills}</p>
          <div className={`rounded-lg border ${border} ${cardBg} p-3 space-y-1.5`}>
            {upcomingBills.map(({ subscription, date }) => (
              <div key={subscription.id} className={`flex items-baseline gap-3 text-sm ${subtext}`}>
                <span className={`w-14 flex-shrink-0 text-xs ${muted}`}>{formatDate(date)}</span>
                <span className="flex-1 min-w-0 truncate">{subscription.name}</span>
                <span className={`font-medium ${text}`}>{fmtExact(subscription.amount)}</span>
              </div>
            ))}
            {reserve > 0 && (
              <p className={`text-xs pt-1 ${muted}`}>{tpl(t.yearlyProjection.reserve, { amount: fmt(reserve) })}</p>
            )}
          </div>
        </div>
      )}

      {priceIncreases.length > 0 && (
        <div className="px-4 pb-4">
          <p className={`text-xs uppercase tracking-wider mb-2 ${muted}`}>{t.yearlyProjection.priceIncreases}</p>
          <div className={`rounded-lg border ${border} ${cardBg} p-3 space-y-1.5`}>
            {priceIncreases.map(({ subscription, previousAmount, extraPerYear }) => (
              <div key={subscription.id} className={`text-sm ${subtext}`}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 truncate">{subscription.name}</span>
                  <span className={`flex-shrink-0 font-medium ${isDarkMode ? "text-red-400" : "text-red-600"}`}>
                    +{tpl(t.yearlyProjection.costPerYear, { amount: fmtExact(extraPerYear) })}
                  </span>
                </div>
                <p className={`text-xs ${muted}`}>
                  {tpl(t.yearlyProjection.priceChange, {
                    from: fmtExact(previousAmount),
                    to: fmtExact(subscription.amount),
                    date: formatDate(subscription.startDate, "numeric"),
                  })}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="px-4 pb-4 space-y-2">
        <p className={`text-xs uppercase tracking-wider ${muted}`}>{t.yearlyProjection.categoryAnnualCostBreakdown}</p>
        {categoryCosts.map(({ category, subscriptions: entries, annualTotal }) => (
          <details key={category} className={`rounded-lg border ${border} ${cardBg} p-3`}>
            <summary className="cursor-pointer">
              <span className={`text-sm font-medium ${subtext}`}>
                {category || t.yearlyProjection.withoutCategory}
              </span>
              <span className={`ml-2 text-xs ${muted}`}>{entries.length}</span>
              <span className={`float-right text-sm font-semibold ${text}`}>
                {tpl(t.yearlyProjection.costPerYear, { amount: fmt(annualTotal) })}
              </span>
            </summary>
            <div className={`mt-2 text-xs ${muted} space-y-1`}>
              {entries.map((sub) => (
                <div key={sub.id} className="flex items-center justify-between gap-2">
                  <span className="truncate">{sub.name}</span>
                  <span>{tpl(t.yearlyProjection.costPerYear, { amount: fmtExact(getAnnualCost(sub)) })}</span>
                </div>
              ))}
            </div>
          </details>
        ))}
      </div>

      {/* ── Per-subscription annual breakdown ── */}
      <div className="px-4 pb-4">
        <p className={`text-xs uppercase tracking-wider mb-2 ${muted}`}>{t.yearlyProjection.annualCostBreakdown}</p>
        <div className="space-y-1">
          {breakdown.map((sub) => {
            const yearly = getAnnualCost(sub);
            const pct = projectedAnnual > 0 ? (yearly / projectedAnnual) * 100 : 0;
            return (
              <div key={sub.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto_minmax(3.5rem,6rem)] gap-2 items-center">
                <div className={`text-sm min-w-0 ${subtext}`}>
                  <span className="truncate">{sub.name}</span>
                  {sub.category && <span className={`ml-1.5 text-xs ${muted}`}>· {sub.category}</span>}
                </div>
                <span className={`text-xs ${muted} whitespace-nowrap text-right`}>
                  {sub.frequency !== "yearly" && sub.frequency !== "once"
                    ? tpl(t.yearlyProjection.costPerFrequency, { amount: fmtExact(sub.amount), frequency: formatFrequencyLabel(sub.frequency) })
                    : ""}
                </span>
                <span className={`text-sm font-medium whitespace-nowrap text-right ${text}`}>{tpl(t.yearlyProjection.costPerYear, { amount: fmt(yearly) })}</span>
                <div className={`h-1.5 rounded-full overflow-hidden ${isDarkMode ? "bg-gray-700" : "bg-gray-200"}`}>
                  <div className="h-full bg-blue-500 rounded-full" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default YearlyProjection;
