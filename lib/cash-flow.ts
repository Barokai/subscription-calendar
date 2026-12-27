import { getBankDebitTotal, getBillPeriod } from "@/lib/card-bills";
import type { CardPurchase } from "@/lib/card-purchases";
import type { CreditCard } from "@/lib/credit-cards";
import { getMonthlyAmount, toIsoDate } from "@/lib/frequency-utils";
import type { Income } from "@/lib/incomes";
import type { Subscription } from "@/lib/subscriptions";

const DAYS_PER_MONTH = 365 / 12;
/** A shorter history says too little: two purchases in one week are not a monthly habit of eight. */
const MIN_HISTORY_DAYS = 28;

export interface CardSpending {
  /** Average of single purchases per month, over the last 12 months at most */
  average: number;
  /** Middle month: holidays and single large purchases hardly change it. Null with fewer than three whole months. */
  typical: number | null;
}

export interface CashFlowMonth {
  isoMonth: string; // YYYY-MM
  incomeTotal: number;
  /** Includes `estimatedTotal` */
  expenseTotal: number;
  /** Card purchases that are expected but not known yet */
  estimatedTotal: number;
  net: number;
  runningBalance: number;
}

function toDays(iso: string): number {
  return Date.parse(`${iso}T00:00:00Z`) / 86_400_000;
}

/** Last day with known purchases, or "" if there are none. Later days have not been imported yet. */
function getLastPurchaseDate(purchases: CardPurchase[], cardId: string): string {
  return purchases.reduce((last, p) => (p.creditCardId === cardId && p.purchaseDate > last ? p.purchaseDate : last), "");
}

/** What a card is usually used for besides recurring payments, or null if it has no purchases. */
export function getCardSpending(purchases: CardPurchase[], cardId: string): CardSpending | null {
  const last = getLastPurchaseDate(purchases, cardId);
  if (!last) {
    return null;
  }
  const own = purchases.filter((p) => p.creditCardId === cardId && toDays(last) - toDays(p.purchaseDate) < 365);
  const first = own.reduce((min, p) => (p.purchaseDate < min ? p.purchaseDate : min), last);
  const days = Math.max(toDays(last) - toDays(first) + 1, MIN_HISTORY_DAYS);
  const total = own.reduce((sum, p) => sum + p.amount, 0);

  // The first and the last month are usually incomplete.
  const months: number[] = [];
  const [firstYear, firstMonth] = first.split("-").map(Number);
  for (let index = firstYear * 12 + firstMonth; ; index++) {
    const isoMonth = toIsoDate(Math.floor(index / 12), index % 12, 1).slice(0, 7);
    if (isoMonth >= last.slice(0, 7)) {
      break;
    }
    months.push(own.filter((p) => p.purchaseDate.startsWith(isoMonth)).reduce((sum, p) => sum + p.amount, 0));
  }
  months.sort((a, b) => a - b);
  const middle = (months.length - 1) / 2;

  return {
    average: Math.max(0, (total / days) * DAYS_PER_MONTH),
    typical:
      months.length >= 3 ? Math.max(0, (months[Math.floor(middle)] + months[Math.ceil(middle)]) / 2) : null,
  };
}

/**
 * Income and bank debits per month, starting with what is still to come after today: everything
 * before is already part of the start balance. Amounts must be in euros.
 */
export function getCashFlow({
  subscriptions,
  incomes,
  creditCards,
  purchases,
  spendingPerMonth,
  startBalance,
  todayIso,
  months = 12,
}: {
  subscriptions: Subscription[];
  incomes: Income[];
  creditCards: CreditCard[];
  purchases: CardPurchase[];
  /** Expected single purchases per month, by card id */
  spendingPerMonth: Record<string, number>;
  startBalance: number;
  todayIso: string;
  months?: number;
}): CashFlowMonth[] {
  const lastPurchases = new Map(creditCards.map((card) => [card.id, getLastPurchaseDate(purchases, card.id)]));

  // Only for the days of a bill whose purchases are not known yet
  const getEstimate = (card: CreditCard, month: number, year: number): number => {
    const { previousClosing, closing, debitDate } = getBillPeriod(card, month, year);
    if (debitDate <= todayIso) {
      return 0;
    }
    const last = lastPurchases.get(card.id) ?? "";
    const unknownDays = toDays(closing) - toDays(last > previousClosing ? last : previousClosing);
    return Math.max(0, unknownDays) * ((spendingPerMonth[card.id] ?? 0) / DAYS_PER_MONTH);
  };

  const [startYear, startMonth] = todayIso.split("-").map(Number);
  let runningBalance = startBalance;
  return Array.from({ length: months }, (_, i) => {
    const index = startYear * 12 + startMonth - 1 + i;
    const year = Math.floor(index / 12);
    const month = index % 12;
    const incomeTotal = incomes.reduce((sum, income) => sum + getMonthlyAmount(income, month, year, todayIso), 0);
    const estimatedTotal = creditCards.reduce((sum, card) => sum + getEstimate(card, month, year), 0);
    const expenseTotal =
      getBankDebitTotal(subscriptions, purchases, creditCards, month, year, todayIso) + estimatedTotal;
    const net = incomeTotal - expenseTotal;
    runningBalance += net;
    return {
      isoMonth: toIsoDate(year, month, 1).slice(0, 7),
      incomeTotal,
      expenseTotal,
      estimatedTotal,
      net,
      runningBalance,
    };
  });
}

/** Income minus bank debits after one day up to and including another, without estimates. Amounts must be in euros. */
export function getNetBetween({
  subscriptions,
  incomes,
  creditCards,
  purchases,
  afterIso,
  untilIso,
}: {
  subscriptions: Subscription[];
  incomes: Income[];
  creditCards: CreditCard[];
  purchases: CardPurchase[];
  afterIso: string;
  untilIso: string;
}): number {
  if (untilIso <= afterIso) {
    return 0;
  }
  const getIndex = (iso: string) => {
    const [year, month] = iso.split("-").map(Number);
    return year * 12 + month - 1;
  };
  const getNet = (index: number, after: string): number => {
    const year = Math.floor(index / 12);
    const month = index % 12;
    const income = incomes.reduce((sum, entry) => sum + getMonthlyAmount(entry, month, year, after), 0);
    return income - getBankDebitTotal(subscriptions, purchases, creditCards, month, year, after);
  };
  const last = getIndex(untilIso);
  let net = -getNet(last, untilIso);
  for (let index = getIndex(afterIso); index <= last; index++) {
    net += getNet(index, afterIso);
  }
  return net;
}
