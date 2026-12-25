import { countPaymentsUntil, getNextPaymentDate } from "@/lib/frequency-utils";
import { getPreviousIsoDate } from "@/lib/subscription-versioning";
import type { Subscription } from "@/lib/subscriptions";

/** Shared by subscriptions and incomes. */
type Entry = Pick<Subscription, "amount" | "frequency" | "startDate" | "endDate" | "dayOfMonth">;
type EntryInput = Omit<Entry, "endDate"> & { endDate?: string | null };

/**
 * First day on which a new amount can apply: the next payment after today. Null if a new amount changes
 * nothing in the past or nothing is to come: then there is nothing to choose.
 */
export function getPriceChangeDate(entry: Entry, todayIso: string): string | null {
  if (entry.frequency === "once" || countPaymentsUntil(entry, todayIso) === 0) {
    return null;
  }
  const next = getNextPaymentDate(entry, todayIso);
  // A payment due today has been made with the old amount.
  return next === todayIso ? getPaymentAfter(entry, todayIso) : next;
}

function getPaymentAfter(entry: Entry, dateIso: string): string | null {
  const next = new Date(`${dateIso}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return getNextPaymentDate(entry, next.toISOString().slice(0, 10));
}

/**
 * Splits an entry so that `input` applies from a day on: the old entry ends the day before, the new one
 * starts with its first payment, which keeps the rhythm of yearly or weekly payments.
 * Null if there is nothing to split, because one of the two would never be charged.
 */
export function planPriceChange(
  entry: Entry,
  input: EntryInput,
  fromIso: string
): { previousEndDate: string; startDate: string } | null {
  const previousEndDate = getPreviousIsoDate(fromIso);
  const startDate = getNextPaymentDate({ ...input, endDate: input.endDate ?? null }, fromIso);
  if (!previousEndDate || !startDate || countPaymentsUntil(entry, previousEndDate) === 0) {
    return null;
  }
  return { previousEndDate, startDate };
}

/** Saves an edited entry: for all its payments, or only from a day on. */
export async function saveEntry<I extends EntryInput>(
  entry: Entry,
  input: I,
  fromIso: string | null,
  actions: { update: (input: Partial<I>) => Promise<void>; create: (input: I) => Promise<void> }
): Promise<void> {
  const plan = fromIso === null ? null : planPriceChange(entry, input, fromIso);
  if (!plan) {
    await actions.update(input);
    return;
  }
  await actions.update({ endDate: plan.previousEndDate } as Partial<I>);
  try {
    await actions.create({ ...input, startDate: plan.startDate });
  } catch (error) {
    // Otherwise the entry would just end.
    await actions.update({ endDate: entry.endDate } as Partial<I>);
    throw error;
  }
}
