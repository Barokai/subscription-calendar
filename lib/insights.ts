import { getNextPaymentDate } from "@/lib/frequency-utils";
import { findMatchingSubscriptions } from "@/lib/subscription-versioning";
import type { Subscription } from "@/lib/subscriptions";

const PAYMENTS_PER_YEAR: Record<string, number> = {
  once: 0,
  yearly: 1,
  biannually: 2,
  quarterly: 4,
  monthly: 12,
  biweekly: 26,
  weekly: 52,
  daily: 365,
};
/** Several months apart, so easily forgotten */
const RARE = ["quarterly", "biannually", "yearly"];

/** What a recurring entry costs in a whole year. */
export function getAnnualCost(subscription: Pick<Subscription, "amount" | "frequency">): number {
  return subscription.amount * (PAYMENTS_PER_YEAR[subscription.frequency] ?? 12);
}

/** Recurring entries that have not ended, including those that start later. */
export function getActiveSubscriptions(subscriptions: Subscription[], todayIso: string): Subscription[] {
  return subscriptions.filter((s) => s.frequency !== "once" && (s.endDate === null || s.endDate >= todayIso));
}

export interface UpcomingBill {
  subscription: Subscription;
  date: string;
}

/** Quarterly to yearly payments due up to `untilIso`, soonest first. */
export function getUpcomingBills(subscriptions: Subscription[], todayIso: string, untilIso: string): UpcomingBill[] {
  return subscriptions
    .filter((subscription) => RARE.includes(subscription.frequency))
    .flatMap((subscription) => {
      const date = getNextPaymentDate(subscription, todayIso);
      return date !== null && date <= untilIso ? [{ subscription, date }] : [];
    })
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** What to put aside each month to have the money for all quarterly to yearly payments. */
export function getMonthlyReserve(subscriptions: Subscription[], todayIso: string): number {
  return (
    getActiveSubscriptions(subscriptions, todayIso)
      .filter((subscription) => RARE.includes(subscription.frequency))
      .reduce((sum, subscription) => sum + getAnnualCost(subscription), 0) / 12
  );
}

export interface PriceIncrease {
  subscription: Subscription;
  previousAmount: number;
  extraPerYear: number;
}

/** Entries that replaced a cheaper one of the same name since `sinceIso`, most expensive increase first. */
export function getPriceIncreases(subscriptions: Subscription[], todayIso: string, sinceIso: string): PriceIncrease[] {
  return getActiveSubscriptions(subscriptions, todayIso)
    .filter((subscription) => subscription.startDate >= sinceIso)
    .flatMap((subscription) => {
      const previous = findMatchingSubscriptions(subscriptions, subscription)
        .filter(
          (s) =>
            s.userId === subscription.userId &&
            s.frequency === subscription.frequency &&
            s.currency === subscription.currency &&
            s.endDate !== null &&
            s.endDate < subscription.startDate
        )
        .sort((a, b) => b.startDate.localeCompare(a.startDate))[0];
      const extraPerYear = previous ? getAnnualCost(subscription) - getAnnualCost(previous) : 0;
      return extraPerYear >= 0.01 ? [{ subscription, previousAmount: previous.amount, extraPerYear }] : [];
    })
    .sort((a, b) => b.extraPerYear - a.extraPerYear);
}

export interface CategoryCost {
  /** "" for entries without one */
  category: string;
  subscriptions: Subscription[];
  annualTotal: number;
}

/** Annual costs by category, highest first; the entries within too. */
export function getCategoryCosts(subscriptions: Subscription[]): CategoryCost[] {
  const byCategory = new Map<string, Subscription[]>();
  for (const subscription of subscriptions) {
    const category = subscription.category ?? "";
    byCategory.set(category, [...(byCategory.get(category) ?? []), subscription]);
  }
  return [...byCategory]
    .map(([category, entries]) => ({
      category,
      subscriptions: [...entries].sort((a, b) => getAnnualCost(b) - getAnnualCost(a)),
      annualTotal: entries.reduce((sum, subscription) => sum + getAnnualCost(subscription), 0),
    }))
    .sort((a, b) => b.annualTotal - a.annualTotal);
}

/** Change in percent; null if it started from nothing, because then there is no percentage. */
export function getPercentChange(from: number, to: number): number | null {
  if (from === 0) {
    return to === 0 ? 0 : null;
  }
  return ((to - from) / from) * 100;
}
