import type { CardPurchase } from "@/lib/card-purchases";
import { getPaymentDatesBetween } from "@/lib/frequency-utils";
import { getDistinctWords, getHealthInsurers, getMerchant, getMerchantKey, getPurchaseCategory, isSameMerchant } from "@/lib/purchase-categories";
import type { Subscription } from "@/lib/subscriptions";

export interface HealthInsurer {
  name: string;
  /** Paid for contracts with the name of the insurer; 0 for a statutory insurance, for example */
  premiums: number;
  /** Positive */
  refunded: number;
}

export interface HealthBill {
  id: string;
  date: string;
  name: string;
  amount: number;
  /** In order of payment, positive amounts */
  refunds: { insurer: string; date: string; amount: number }[];
  refunded: number;
}

export interface HealthRefunds {
  /** Highest refunds first */
  insurers: HealthInsurer[];
  /** Bills with refunds, in order of their date; a bill may be from the year before */
  bills: HealthBill[];
  /** Refunds whose bill was not found */
  unassigned: { count: number; amount: number };
}

const MAX_DAYS_TO_REFUND = 400;
const toCents = (amount: number) => Math.round(amount * 100);

/** "20.04.2026", "200426" or "2026-04-20" */
function mentionsDate(text: string, isoDate: string): boolean {
  const [year, month, day] = isoDate.split("-");
  return [`${day}.${month}.${year}`, `${day}${month}${year.slice(2)}`, isoDate].some((date) =>
    new RegExp(`(?<!\\d)${date.replaceAll(".", "\\.")}(?!\\d)`).test(text)
  );
}

function mentionsAmount(text: string, amount: number): boolean {
  const [euros, cents] = amount.toFixed(2).split(".");
  return new RegExp(`(?<![\\d.,])${euros}[.,]${cents}(?!\\d)`).test(text);
}

function isPossible(refund: CardPurchase, bill: CardPurchase): boolean {
  const days = (Date.parse(refund.purchaseDate) - Date.parse(bill.purchaseDate)) / 86_400_000;
  return days >= 0 && days <= MAX_DAYS_TO_REFUND;
}

/**
 * Refunds of health insurers are assigned to bills that the text mentions
 * by day or amount, then to bills that are paid back in full, by one insurer or by two together.
 */
export function getHealthRefunds(
  purchases: CardPurchase[],
  subscriptions: Subscription[],
  year: number,
  todayIso: string
): HealthRefunds {
  const health = purchases
    .filter((purchase) => getPurchaseCategory(purchase) === "health")
    .sort((a, b) => a.purchaseDate.localeCompare(b.purchaseDate));
  const insurerKeys = getHealthInsurers(purchases);
  const isInsurer = ({ description }: CardPurchase) => insurerKeys.has(getMerchantKey(description));
  const paid = health.filter((purchase) => purchase.amount > 0 && !isInsurer(purchase));
  const refunds = health.filter((purchase) => purchase.amount < 0 && isInsurer(purchase));

  const open = new Map(paid.map((bill) => [bill.id, toCents(bill.amount)]));
  const assigned = new Map<string, CardPurchase[]>();
  const waiting = new Set(refunds);
  const getOpen = (bill: CardPurchase) => open.get(bill.id) ?? 0;
  const assign = (refund: CardPurchase, bill: CardPurchase | undefined) => {
    if (!bill) { return; }
    waiting.delete(refund);
    open.set(bill.id, getOpen(bill) + toCents(refund.amount));
    assigned.set(bill.id, [...(assigned.get(bill.id) ?? []), refund]);
  };

  const byText = (matches: (text: string, bill: CardPurchase) => boolean) =>
    waiting.forEach((refund) => {
      const bills = paid.filter(
        (bill) => isPossible(refund, bill) && getOpen(bill) >= -toCents(refund.amount) && matches(refund.description, bill)
      );
      assign(refund, bills.sort((a, b) => getOpen(b) - getOpen(a))[0]);
    });
  byText((text, bill) => mentionsAmount(text, bill.amount));
  byText((text, bill) => mentionsDate(text, bill.purchaseDate));

  // The latest bill is the most likely one
  const findLastOpen = (cents: number, refund: CardPurchase, started: boolean) =>
    paid.findLast((bill) => getOpen(bill) === cents && assigned.has(bill.id) === started && isPossible(refund, bill));
  waiting.forEach((refund) => assign(refund, findLastOpen(-toCents(refund.amount), refund, true)));
  waiting.forEach((first) => {
    for (const second of waiting) {
      if (isSameMerchant(first.description, second.description)) { continue; }
      const earlier = first.purchaseDate < second.purchaseDate ? first : second;
      const bill = findLastOpen(-toCents(first.amount) - toCents(second.amount), earlier, false);
      if (bill) {
        assign(first, bill);
        assign(second, bill);
        return;
      }
    }
  });
  waiting.forEach((refund) => assign(refund, findLastOpen(-toCents(refund.amount), refund, false)));

  const isInYear = (purchase: CardPurchase) => purchase.purchaseDate.startsWith(`${year}-`);
  const until = todayIso < `${year}-12-31` ? todayIso : `${year}-12-31`;
  const insurers = new Map<string, HealthInsurer>();
  refunds.filter(isInYear).forEach(({ description, amount }) => {
    const name = getMerchant(description);
    const key = getMerchantKey(description);
    const insurer = insurers.get(key) ?? { name, premiums: getPremiums(name, subscriptions, `${year}-01-01`, until), refunded: 0 };
    insurers.set(key, { ...insurer, refunded: insurer.refunded - amount });
  });
  const unassigned = [...waiting].filter(isInYear);

  return {
    insurers: [...insurers.values()].sort((a, b) => b.refunded - a.refunded),
    bills: paid.flatMap((bill) => {
      const parts = (assigned.get(bill.id) ?? []).sort((a, b) => a.purchaseDate.localeCompare(b.purchaseDate));
      if (!parts.some(isInYear) && !(parts.length > 0 && isInYear(bill))) {
        return [];
      }
      return {
        id: bill.id,
        date: bill.purchaseDate,
        name: getMerchant(bill.description),
        amount: bill.amount,
        refunds: parts.map((part) => ({
          insurer: getMerchant(part.description), date: part.purchaseDate, amount: -part.amount,
        })),
        refunded: bill.amount - getOpen(bill) / 100,
      };
    }),
    unassigned: { count: unassigned.length, amount: unassigned.reduce((sum, { amount }) => sum - amount, 0) },
  };
}

/** Insurers sell other contracts as well: only those named after the insurer count. */
function getPremiums(insurer: string, subscriptions: Subscription[], fromIso: string, toIso: string): number {
  const words = getDistinctWords(insurer);
  return subscriptions
    .filter((sub) => {
      const subWords = getDistinctWords(sub.name);
      return words.every((word) => subWords.includes(word));
    })
    .reduce((sum, sub) => sum + sub.amount * getPaymentDatesBetween(sub, fromIso, toIso).length, 0);
}
