"use client";

import React, { useState } from "react";
import type { CalendarPopups } from "@/hooks/useCalendarPopups";
import { type CalendarDay, getCalendarDays, getWeekdayNames } from "@/lib/calendar-grid";
import type { CardBill } from "@/lib/card-bills";
import type { CardPurchase } from "@/lib/card-purchases";
import type { CreditCard } from "@/lib/credit-cards";
import { useI18n } from "@/lib/i18n";
import type { Income } from "@/lib/incomes";
import type { DayTotals } from "@/lib/month-totals";
import type { Subscription } from "@/lib/subscriptions";
import { DayIcons, getIncomesForDay, getSubscriptionsForDay } from "./calendar-helpers";
import { getFirstDayOfWeek } from "./date-utils";
import styles from "../styles/calendar.module.css";

interface CalendarGridProps {
  currentDate: Date;
  subscriptions: Subscription[];
  incomes: Income[];
  /** Totals in euros by day of the current month */
  dayTotals: Record<number, DayTotals>;
  creditCards: CreditCard[];
  getBillsForDay: (day: number, month: number, year: number) => CardBill[];
  getPurchasesForDay: (day: number, month: number, year: number) => CardPurchase[];
  popups: CalendarPopups;
  isSubscriptionEditable: (subscription: Subscription) => boolean;
  formatAmount: (amount: number) => string;
  isDarkMode: boolean;
  userLocale: string;
  onDayClick: (day: number, month: number, year: number, subscriptions: Subscription[], incomes: Income[]) => void;
  /** A subscription was dragged to another day */
  onMoveSubscription: (subscription: Subscription, targetDay: number) => void;
}

export default function CalendarGrid({
  currentDate,
  subscriptions,
  incomes,
  dayTotals,
  creditCards,
  getBillsForDay,
  getPurchasesForDay,
  popups,
  isSubscriptionEditable,
  formatAmount,
  isDarkMode,
  userLocale,
  onDayClick,
  onMoveSubscription,
}: CalendarGridProps) {
  const { t } = useI18n();
  const [draggedSubscription, setDraggedSubscription] = useState<Subscription | null>(null);
  const [dropTargetDayKey, setDropTargetDayKey] = useState<string | null>(null);

  const month = currentDate.getMonth();
  const year = currentDate.getFullYear();
  const firstDayOfWeek = getFirstDayOfWeek(userLocale);

  const maxExpenseDay = Math.max(0, ...Object.values(dayTotals).map((totals) => totals.expenseTotal));
  const maxIncomeDay = Math.max(0, ...Object.values(dayTotals).map((totals) => totals.incomeTotal));

  /** For the narrow days on phones: whole euros, thousands from 10,000 on */
  const formatShort = (amount: number): string =>
    amount.toLocaleString(userLocale, amount < 9999.5 ? { maximumFractionDigits: 0 } : { notation: "compact" });

  const getDayLabel = ({ day, month: dayMonth, year: dayYear }: CalendarDay, totals: DayTotals | null): string =>
    [
      new Date(dayYear, dayMonth, day).toLocaleDateString(userLocale, { weekday: "long", day: "numeric", month: "long" }),
      totals?.expenseTotal && `${t.nav.expenses} ${formatAmount(totals.expenseTotal)}`,
      totals?.incomeTotal && `${t.nav.income} ${formatAmount(totals.incomeTotal)}`,
    ]
      .filter(Boolean)
      .join(", ");

  const handleSubscriptionDragStart = (
    subscription: Subscription,
    event: React.DragEvent<HTMLDivElement>
  ): void => {
    if (!isSubscriptionEditable(subscription)) {
      return;
    }

    popups.cancelSubscriptionHover();
    setDraggedSubscription(subscription);
    setDropTargetDayKey(null);
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", subscription.id);
  };

  const handleSubscriptionDragEnd = (): void => {
    setDraggedSubscription(null);
    setDropTargetDayKey(null);
  };

  const handleDayDragOver = (
    event: React.DragEvent<HTMLDivElement>,
    dayObj: CalendarDay,
    dayKey: string
  ): void => {
    // The month before or after: only the day would change, not the month
    if (!draggedSubscription || !dayObj.isCurrentMonth) {
      setDropTargetDayKey(null);
      return;
    }
    if (!isSubscriptionEditable(draggedSubscription)) {
      handleSubscriptionDragEnd();
      return;
    }

    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    setDropTargetDayKey(dayKey);
  };

  const handleDayDrop = (
    event: React.DragEvent<HTMLDivElement>,
    dayObj: CalendarDay
  ): void => {
    event.preventDefault();

    if (!draggedSubscription) {
      return;
    }

    if (draggedSubscription.dayOfMonth === dayObj.day) {
      handleSubscriptionDragEnd();
      return;
    }

    onMoveSubscription(draggedSubscription, dayObj.day);
    handleSubscriptionDragEnd();
  };

  return (
    <>
      <div className="grid grid-cols-7 mb-2">
        {getWeekdayNames(userLocale, firstDayOfWeek).map((day) => (
          <div
            key={day}
            className="text-center p-1 sm:p-2 text-xs sm:text-base font-medium bg-gray-200 text-gray-700 dark:bg-gray-800 dark:text-gray-300 rounded-md mx-0.5"
          >
            {day}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1 items-start">
        {getCalendarDays(year, month, firstDayOfWeek, new Date()).map((dayObj, index) => {
          const dayKey = `${dayObj.year}-${dayObj.month}-${dayObj.day}`;
          const daySubscriptions = dayObj.isCurrentMonth
            ? getSubscriptionsForDay(
                dayObj.day,
                subscriptions,
                month,
                year
              )
            : [];
          const dayIncomes = dayObj.isCurrentMonth
            ? getIncomesForDay(
                dayObj.day,
                incomes,
                month,
                year
              )
            : [];
          const isGrayed = !dayObj.isCurrentMonth;
          const dayBills = getBillsForDay(dayObj.day, dayObj.month, dayObj.year);
          const dayPurchases = getPurchasesForDay(dayObj.day, dayObj.month, dayObj.year);

          const fin = dayTotals[dayObj.day] ?? { expenseTotal: 0, incomeTotal: 0 };
          const net = fin.incomeTotal - fin.expenseTotal;
          const hasBoth = fin.incomeTotal > 0 && fin.expenseTotal > 0;

          let tintColor: string | undefined;
          if (!isGrayed && (fin.expenseTotal > 0 || fin.incomeTotal > 0)) {
            const MAX_OPACITY = 0.22;
            const MIN_OPACITY = 0.06;
            if (net < 0) {
              const relative = maxExpenseDay > 0 ? Math.min(Math.abs(net) / maxExpenseDay, 1) : 1;
              const intensity = MIN_OPACITY + relative * (MAX_OPACITY - MIN_OPACITY);
              tintColor = `rgba(239,68,68,${intensity.toFixed(3)})`;
            } else {
              const relative = maxIncomeDay > 0 ? Math.min(net / maxIncomeDay, 1) : 1;
              const intensity = MIN_OPACITY + relative * (MAX_OPACITY - MIN_OPACITY);
              tintColor = `rgba(34,197,94,${intensity.toFixed(3)})`;
            }
          }

          const isExpanded = popups.expandedDays.has(dayKey);

          return (
            // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- the button with the day number is for the keyboard; its click arrives here
            <div
              key={`${dayKey}-${index}`}
              className={`rounded-md ${isExpanded ? styles.calendarDayExpanded : styles.calendarDay} ${
                isDarkMode ? "bg-gray-800" : "bg-gray-100"
              } ${isGrayed ? "opacity-40" : ""} ${
                dayObj.isToday ? "ring-2 ring-blue-500" : ""
              } ${
                dropTargetDayKey === dayKey ? "ring-2 ring-green-500 ring-offset-1 ring-offset-transparent" : ""
              }`}
              onDragEnter={(event) => handleDayDragOver(event, dayObj, dayKey)}
              onDragOver={(event) => handleDayDragOver(event, dayObj, dayKey)}
              onDrop={(event) => handleDayDrop(event, dayObj)}
              onClick={() => {
                if (isExpanded) {
                  popups.toggleDayExpansion(dayKey);
                  return;
                }
                onDayClick(
                  dayObj.day,
                  dayObj.month,
                  dayObj.year,
                  daySubscriptions,
                  dayIncomes
                );
              }}
            >
              <div className={isExpanded ? styles.calendarDayContentExpanded : styles.calendarDayContent}>
                {tintColor && (
                  <div
                    className="absolute inset-0 rounded-md pointer-events-none"
                    style={{ backgroundColor: tintColor, zIndex: 0 }}
                  />
                )}

                <div className="text-right text-sm sm:text-base font-medium sm:mb-1">
                  {/* For the keyboard; the click is handled by the whole day */}
                  <button
                    type="button"
                    className="relative px-0.5 rounded"
                    style={{ zIndex: 1 }}
                    aria-current={dayObj.isToday ? "date" : undefined}
                    aria-label={getDayLabel(dayObj, isGrayed ? null : fin)}
                  >
                    {dayObj.day}
                  </button>
                </div>

                {!isGrayed && (
                  <div className="sm:hidden mt-auto relative text-right text-[10px] leading-3 font-medium" style={{ zIndex: 1 }}>
                    {fin.incomeTotal > 0 && (
                      <div className={isDarkMode ? "text-green-400" : "text-green-800"}>+{formatShort(fin.incomeTotal)}</div>
                    )}
                    {fin.expenseTotal > 0 && <div>−{formatShort(fin.expenseTotal)}</div>}
                  </div>
                )}

                {(daySubscriptions.length > 0 || dayIncomes.length > 0 || dayBills.length > 0 || dayPurchases.length > 0) && (
                  <DayIcons
                    daySubscriptions={daySubscriptions}
                    dayIncomes={dayIncomes}
                    dayBills={dayBills}
                    dayPurchases={dayPurchases}
                    creditCards={creditCards}
                    formatAmount={formatAmount}
                    expandedDays={popups.expandedDays}
                    dayKey={dayKey}
                    handleSubscriptionHover={popups.handleSubscriptionHover}
                    handleSubscriptionLeave={popups.handleSubscriptionLeave}
                    handleSubscriptionClick={popups.handleSubscriptionClick}
                    handleSubscriptionDragStart={handleSubscriptionDragStart}
                    handleSubscriptionDragEnd={handleSubscriptionDragEnd}
                    isSubscriptionEditable={isSubscriptionEditable}
                    readOnlySuffixLabel={t.calendar.readOnlySuffix}
                    toggleDayExpansion={popups.toggleDayExpansion}
                    handleIncomeHover={popups.handleIncomeHover}
                    handleIncomeLeave={popups.handleIncomeLeave}
                    handleIncomeClick={popups.handleIncomeClick}
                  />
                )}

                {!isGrayed && (fin.expenseTotal > 0 || fin.incomeTotal > 0) && (
                  <div className="hidden sm:flex absolute bottom-0 left-0 right-0 h-1.5 rounded-b-md overflow-hidden" style={{ zIndex: 2 }}>
                    {fin.incomeTotal > 0 && (
                      <div
                        className="h-full cursor-default"
                        title={`+ ${formatAmount(fin.incomeTotal)}`}
                        style={{
                          width: hasBoth
                            ? `${(fin.incomeTotal / (fin.incomeTotal + fin.expenseTotal) * 100).toFixed(1)}%`
                            : '100%',
                          backgroundColor: 'rgba(34,197,94,0.85)',
                        }}
                      />
                    )}
                    {fin.expenseTotal > 0 && (
                      <div
                        className="h-full flex-1 cursor-default"
                        title={`− ${formatAmount(fin.expenseTotal)}`}
                        style={{ backgroundColor: 'rgba(239,68,68,0.85)' }}
                      />
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
