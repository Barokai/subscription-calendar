import type { CardPurchase } from "@/lib/card-purchases";
import type { CreditCard } from "@/lib/credit-cards";
import { getBillingDay, getMonthlyAmount, getPaymentDatesBetween, toIsoDate } from "@/lib/frequency-utils";
import type { Subscription } from "@/lib/subscriptions";

type BillingCycle = Pick<CreditCard, "statementDay" | "dueDay">;

export interface CardBillItem {
  /** Unique within a bill */
  key: string;
  name: string;
  amount: number;
  currency: string;
  /** Day on which the card was used (YYYY-MM-DD) */
  date: string;
}

export interface CardBill {
  card: CreditCard;
  /** Day on which the bank account is debited (YYYY-MM-DD) */
  debitDate: string;
  items: CardBillItem[];
  total: number;
}

/** Date of a day in a month (0-based) that may lie outside the year, e.g. -1 or 12. */
function dayInMonth(day: number, month: number, year: number): string {
  const first = new Date(year, month, 1);
  return toIsoDate(first.getFullYear(), first.getMonth(), getBillingDay(day, first.getMonth(), first.getFullYear()));
}

/**
 * Months from closing a statement to its debit: the first due day on or after the statement day.
 * Compares the configured days, not the dates: in short months 31 and 30 both become the last day,
 * which would put two statements into one month.
 */
function getDebitMonthOffset(card: BillingCycle): number {
  return card.dueDay >= card.statementDay ? 0 : 1;
}

/** Day on which a card payment is debited from the bank account. */
export function getDebitDate(paymentDate: string, card: BillingCycle): string {
  const [year, month] = paymentDate.split("-").map(Number);
  const closesThisMonth = paymentDate <= dayInMonth(card.statementDay, month - 1, year);
  const closingMonth = closesThisMonth ? month - 1 : month;
  return dayInMonth(card.dueDay, closingMonth + getDebitMonthOffset(card), year);
}

/** The bill debited in the given month (0-based): it covers the days after `previousClosing` up to `closing`. */
export function getBillPeriod(
  card: BillingCycle,
  month: number,
  year: number
): { previousClosing: string; closing: string; debitDate: string } {
  const closingMonth = month - getDebitMonthOffset(card);
  return {
    previousClosing: dayInMonth(card.statementDay, closingMonth - 1, year),
    closing: dayInMonth(card.statementDay, closingMonth, year),
    debitDate: dayInMonth(card.dueDay, month, year),
  };
}

/** The card a subscription is paid with, or undefined for bank payments and unknown cards. */
export function getSubscriptionCard(
  subscription: Pick<Subscription, "paymentMethod" | "creditCardId">,
  cards: CreditCard[]
): CreditCard | undefined {
  return subscription.paymentMethod === "credit_card"
    ? cards.find((card) => card.id === subscription.creditCardId)
    : undefined;
}

/** Card bills debited in the given month (0-based), without empty ones. */
export function getCardBills(
  subscriptions: Subscription[],
  purchases: CardPurchase[],
  cards: CreditCard[],
  month: number,
  year: number
): CardBill[] {
  return cards
    .map((card) => {
      const { previousClosing, closing, debitDate } = getBillPeriod(card, month, year);
      const recurring = subscriptions
        .filter((subscription) => getSubscriptionCard(subscription, cards)?.id === card.id)
        .flatMap((subscription) =>
          getPaymentDatesBetween(subscription, previousClosing, closing)
            .filter((date) => date > previousClosing)
            .map((date) => ({
              key: `${subscription.id}|${date}`,
              name: subscription.name,
              amount: subscription.amount,
              currency: subscription.currency,
              date,
            }))
        );
      const single = purchases
        .filter((p) => p.creditCardId === card.id && p.purchaseDate > previousClosing && p.purchaseDate <= closing)
        .map((p) => ({ key: p.id, name: p.description, amount: p.amount, currency: p.currency, date: p.purchaseDate }));
      const items = [...recurring, ...single].sort((a, b) => a.date.localeCompare(b.date));
      return {
        card,
        debitDate,
        items,
        total: items.reduce((sum, item) => sum + item.amount, 0),
      };
    })
    .filter((bill) => bill.items.length > 0)
    .sort((a, b) => a.debitDate.localeCompare(b.debitDate));
}

/** What leaves the bank account in the given month (0-based): bank payments and card bills, only those after `afterIso`. */
export function getBankDebitTotal(
  subscriptions: Subscription[],
  purchases: CardPurchase[],
  cards: CreditCard[],
  month: number,
  year: number,
  afterIso = ""
): number {
  // A payment whose card is unknown counts on its own day, so that it is not lost.
  const direct = subscriptions
    .filter((subscription) => !getSubscriptionCard(subscription, cards))
    .reduce((sum, subscription) => sum + getMonthlyAmount(subscription, month, year, afterIso), 0);
  const monthPrefix = toIsoDate(year, month, 1).slice(0, 8);
  const directPurchases = purchases
    .filter((p) => p.creditCardId === null && p.purchaseDate.startsWith(monthPrefix) && p.purchaseDate > afterIso)
    .reduce((sum, p) => sum + p.amount, direct);
  return getCardBills(subscriptions, purchases, cards, month, year)
    .filter((bill) => bill.debitDate > afterIso)
    .reduce((sum, bill) => sum + bill.total, directPurchases);
}

// No red, green or blue: the calendar uses them for expenses, income and today.
const CARD_COLORS = ["#a855f7", "#f59e0b", "#06b6d4", "#ec4899", "#a3a3a3"];

/** Color per card, by age, so that adding a card does not change the others. */
export function getCardColor(card: CreditCard, cards: CreditCard[]): string {
  const oldestFirst = [...cards].sort(
    (a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id)
  );
  return CARD_COLORS[Math.max(0, oldestFirst.findIndex((c) => c.id === card.id)) % CARD_COLORS.length];
}
