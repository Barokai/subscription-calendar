import React from "react";
import { Subscription } from "@/lib/subscriptions";
import { Income } from "@/lib/incomes";
import type { CreditCard } from "@/lib/credit-cards";
import type { CardPurchase } from "@/lib/card-purchases";
import { type CardBill, getCardColor, getSubscriptionCard } from "@/lib/card-bills";
import { getPaymentDays, hasDayInterval } from "@/lib/frequency-utils";
import styles from "../styles/calendar.module.css";
import { renderSubscriptionIcon } from "./icon-utils";
import { INCOME_CATEGORY } from "@/lib/entry-symbols";
import { useI18n } from "@/lib/i18n";

// Maximum number of subscriptions/incomes to show per row before "show more"
const MAX_VISIBLE_ICONS = 3;

// The dashed frame of purchases without a card
const BANK_COLOR = "#64748b";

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
  currentMonth: number,
  currentYear: number
): Income[] => {
  return incomes.filter((inc) => getPaymentDays(inc, currentMonth, currentYear).includes(day));
};

/**
 * Renders subscription and income icons with separate rows and "show more" functionality
 */
export const DayIcons: React.FC<{
  daySubscriptions: Subscription[];
  dayIncomes: Income[];
  dayBills: CardBill[];
  dayPurchases: CardPurchase[];
  creditCards: CreditCard[];
  formatAmount: (amount: number) => string;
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
  dayBills,
  dayPurchases,
  creditCards,
  formatAmount,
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

  if (daySubscriptions.length === 0 && dayIncomes.length === 0 && dayBills.length === 0 && dayPurchases.length === 0) {
    return null;
  }

  const purchasesByCard = [
    ...creditCards.map((card) => ({ id: card.id as string | null, name: card.name, color: getCardColor(card, creditCards) })),
    { id: null, name: t.bankPurchases.account, color: BANK_COLOR },
  ]
    .map((source) => ({ ...source, purchases: dayPurchases.filter((p) => p.creditCardId === source.id) }))
    .filter(({ purchases }) => purchases.length > 0);

  return (
    <>
      {/* No click handler: a click opens the day, which lists the payments of the bill.
          Phones have no room for the amount and show a dot in the corner instead. */}
      {dayBills.map((bill, i) => (
        <div
          key={bill.card.id}
          data-card-bill="true"
          className="absolute top-1 left-[var(--dot-left)] w-2 h-2 rounded-full bg-[var(--card-color)] sm:static sm:w-auto sm:h-auto sm:flex-shrink-0 sm:mb-0.5 sm:px-1 sm:rounded sm:bg-transparent sm:border sm:border-[var(--card-color)] sm:text-xs sm:leading-5 sm:truncate cursor-pointer"
          style={{
            "--card-color": getCardColor(bill.card, creditCards),
            "--dot-left": `${0.25 + i * 0.65}rem`,
            zIndex: 1,
          } as React.CSSProperties}
          title={tpl(t.calendar.cardBillTitle, {
            name: bill.card.name,
            amount: formatAmount(bill.total),
            count: bill.items.length,
          })}
        >
          <span className="hidden sm:inline">💳 {formatAmount(bill.total)}</span>
        </div>
      ))}

      {/* One entry per card and one for the bank account; the day view lists the purchases. On phones the day's color has to do. */}
      {purchasesByCard.map(({ id, name, color, purchases }) => {
        const total = formatAmount(purchases.reduce((sum, p) => sum + p.amount, 0));
        return (
          <div
            key={id ?? "bank"}
            data-card-purchases="true"
            className="hidden sm:block relative flex-shrink-0 mb-0.5 px-1 rounded border border-dashed text-xs leading-5 truncate cursor-pointer"
            style={{ borderColor: color, zIndex: 1 }}
            title={tpl(t.calendar.cardPurchasesTitle, { name, amount: total, count: purchases.length })}
          >
            🛒 {total}
          </div>
        );
      })}

      {daySubscriptions.length > 0 && (
        <div className={styles.subscriptionsContainer}>
          {visibleSubscriptions.map((subscription) => {
            const isEditable = isSubscriptionEditable(subscription);
            // Dropping changes the day of month, which these frequencies do not use.
            const isDraggable = isEditable && !hasDayInterval(subscription.frequency);
            const card = getSubscriptionCard(subscription, creditCards);
            const title = card ? `${subscription.name} · ${card.name}` : subscription.name;
            return (
              // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- with the keyboard, the day's button opens a view with all entries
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
                style={card && { border: `3px solid ${getCardColor(card, creditCards)}` }}
                title={isEditable ? title : `${title} (${readOnlySuffixLabel})`}
              >
                {renderSubscriptionIcon(subscription.name, subscription.color, "w-full h-full", subscription.category)}
              </div>
            );
          })}

          {hasMoreSubscriptions && (
            // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- with the keyboard, the day's button opens a view with all entries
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
            // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- with the keyboard, the day's button opens a view with all entries
            <div
              key={income.id}
              data-income-icon="true"
              className={`${styles.subscriptionIcon} cursor-pointer`}
              title={tpl(t.calendar.incomeIconTitle, { name: income.name })}
              onMouseEnter={(e) => { e.stopPropagation(); handleIncomeHover?.(income, e); }}
              onMouseLeave={() => handleIncomeLeave?.()}
              onClick={(e) => { e.stopPropagation(); handleIncomeClick?.(income, e); }}
            >
              {renderSubscriptionIcon(income.name, null, "w-full h-full", INCOME_CATEGORY)}
            </div>
          ))}

          {hasMoreIncomes && (
            // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- with the keyboard, the day's button opens a view with all entries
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

