import React from "react";
import { Subscription } from "@/lib/subscriptions";
import { Income } from "@/lib/incomes";
import { getBillingDay, getPaymentDays, hasDayInterval } from "@/lib/frequency-utils";
import styles from "../styles/calendar.module.css";
import { parseDate } from "./date-utils";
import { renderSubscriptionIcon } from "./icon-utils";
import { useI18n } from "@/lib/i18n";

// Maximum number of subscriptions/incomes to show per row before "show more"
const MAX_VISIBLE_ICONS = 3;

export const getSubscriptionsForDay = (
  day: number,
  subscriptions: Subscription[],
  currentMonth: number,
  currentYear: number
): Subscription[] => {
  return subscriptions.filter((sub) => getPaymentDays(sub, currentMonth, currentYear).includes(day));
};

export const getIncomesForDay = (
  day: number,
  incomes: Income[],
  userLocale: string,
  currentMonth: number,
  currentYear: number
): Income[] => {
  return incomes.filter((inc) => {
    if (getBillingDay(inc.dayOfMonth, currentMonth, currentYear) !== day) {return false;}
    const start = parseDate(inc.startDate, userLocale);
    const startMonth = start.getMonth();
    const startYear = start.getFullYear();
    if (currentYear < startYear || (currentYear === startYear && currentMonth < startMonth)) {return false;}
    if (inc.endDate) {
      const end = parseDate(inc.endDate, userLocale);
      if (currentYear > end.getFullYear() || (currentYear === end.getFullYear() && currentMonth > end.getMonth())) {return false;}
    }
    return true;
  });
};

/**
 * Renders subscription and income icons with separate rows and "show more" functionality
 */
export const DayIcons: React.FC<{
  daySubscriptions: Subscription[];
  dayIncomes: Income[];
  expandedDays: Set<string>;
  dayKey: string;
  handleSubscriptionHover: (subscription: Subscription, event: React.MouseEvent) => void;
  handleSubscriptionLeave: () => void;
  handleSubscriptionClick: (subscription: Subscription, event: React.MouseEvent) => void;
  handleSubscriptionDragStart: (subscription: Subscription, event: React.DragEvent<HTMLDivElement>) => void;
  handleSubscriptionDragEnd: () => void;
  isSubscriptionEditable: (subscription: Subscription) => boolean;
  readOnlySuffixLabel: string;
  toggleDayExpansion: (dayKey: string) => void;
  handleIncomeHover?: (income: Income, event: React.MouseEvent) => void;
  handleIncomeLeave?: () => void;
  handleIncomeClick?: (income: Income, event: React.MouseEvent) => void;
}> = ({
  daySubscriptions,
  dayIncomes,
  expandedDays,
  dayKey,
  handleSubscriptionHover,
  handleSubscriptionLeave,
  handleSubscriptionClick,
  handleSubscriptionDragStart,
  handleSubscriptionDragEnd,
  isSubscriptionEditable,
  readOnlySuffixLabel,
  toggleDayExpansion,
  handleIncomeHover,
  handleIncomeLeave,
  handleIncomeClick,
}) => {
  const { t, tpl } = useI18n();
  const isExpanded = expandedDays.has(dayKey);

  const hasMoreSubscriptions = daySubscriptions.length > MAX_VISIBLE_ICONS;
  const visibleSubscriptions = isExpanded ? daySubscriptions : daySubscriptions.slice(0, MAX_VISIBLE_ICONS);
  const hiddenSubCount = daySubscriptions.length - MAX_VISIBLE_ICONS;

  const hasMoreIncomes = dayIncomes.length > MAX_VISIBLE_ICONS;
  const visibleIncomes = isExpanded ? dayIncomes : dayIncomes.slice(0, MAX_VISIBLE_ICONS);
  const hiddenIncomeCount = dayIncomes.length - MAX_VISIBLE_ICONS;

  if (daySubscriptions.length === 0 && dayIncomes.length === 0) {
    return null;
  }

  return (
    <>
      {daySubscriptions.length > 0 && (
        <div className={styles.subscriptionsContainer}>
          {visibleSubscriptions.map((subscription) => {
            const isEditable = isSubscriptionEditable(subscription);
            // Dropping changes the day of month, which these frequencies do not use.
            const isDraggable = isEditable && !hasDayInterval(subscription.frequency);
            return (
              <div
                key={subscription.id}
                data-subscription-icon="true"
                draggable={isDraggable}
                onMouseEnter={(e) => handleSubscriptionHover(subscription, e)}
                onMouseLeave={handleSubscriptionLeave}
                onClick={(e) => {
                  e.stopPropagation();
                  handleSubscriptionClick(subscription, e);
                }}
                onDragStart={(e) => {
                  if (!isDraggable) {return;}
                  e.stopPropagation();
                  handleSubscriptionDragStart(subscription, e);
                }}
                onDragEnd={handleSubscriptionDragEnd}
                className={`${styles.subscriptionIcon} ${isEditable ? "" : "opacity-70 cursor-default"}`}
                title={isEditable ? subscription.name : `${subscription.name} (${readOnlySuffixLabel})`}
              >
                {renderSubscriptionIcon(subscription.name, subscription.color, "w-full h-full")}
              </div>
            );
          })}

          {hasMoreSubscriptions && (
            <div
              data-show-more="true"
              onClick={(e) => { e.stopPropagation(); toggleDayExpansion(dayKey); }}
              className={styles.moreButton}
              title={isExpanded ? t.calendar.collapseDaySubscriptions : tpl(t.calendar.expandDaySubscriptions, { count: hiddenSubCount })}
              aria-label={isExpanded ? t.calendar.collapseDaySubscriptions : tpl(t.calendar.expandDaySubscriptions, { count: hiddenSubCount })}
            >
              {isExpanded ? `−${hiddenSubCount}` : `+${hiddenSubCount}`}
            </div>
          )}
        </div>
      )}

      {dayIncomes.length > 0 && (
        <div className={styles.incomeRow}>
          {visibleIncomes.map((income) => (
            <div
              key={income.id}
              data-income-icon="true"
              className={`${styles.subscriptionIcon} cursor-pointer`}
              title={tpl(t.calendar.incomeIconTitle, { name: income.name })}
              onMouseEnter={(e) => { e.stopPropagation(); handleIncomeHover?.(income, e); }}
              onMouseLeave={() => handleIncomeLeave?.()}
              onClick={(e) => { e.stopPropagation(); handleIncomeClick?.(income, e); }}
            >
              {renderSubscriptionIcon(income.name, null, "w-full h-full")}
            </div>
          ))}

          {hasMoreIncomes && (
            <div
              data-show-more="true"
              onClick={(e) => { e.stopPropagation(); toggleDayExpansion(dayKey); }}
              className={styles.moreButton}
              title={isExpanded ? t.calendar.collapseDaySubscriptions : tpl(t.calendar.expandDaySubscriptions, { count: hiddenIncomeCount })}
              aria-label={isExpanded ? t.calendar.collapseDaySubscriptions : tpl(t.calendar.expandDaySubscriptions, { count: hiddenIncomeCount })}
            >
              {isExpanded ? `−${hiddenIncomeCount}` : `+${hiddenIncomeCount}`}
            </div>
          )}
        </div>
      )}
    </>
  );
};

/** @deprecated Use DayIcons instead */
export const SubscriptionIcons = DayIcons;
