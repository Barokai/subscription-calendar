import { getNextPaymentDate } from "@/lib/frequency-utils";
import type { Income } from "@/lib/incomes";
import { getAnnualCost } from "@/lib/insights";
import type { Subscription } from "@/lib/subscriptions";

export type ListEntry =
  | { kind: "expense"; entry: Subscription; nextPayment: string | null }
  | { kind: "income"; entry: Income; nextPayment: string | null };

export interface EntryFilter {
  /** Words that must all be in the name or category */
  search: string;
  kind: "all" | "expense" | "income";
  /** Active entries still have a payment to come. */
  status: "active" | "ended" | "all";
  sort: "name" | "next" | "cost";
}

// Without accents, so that "kaffee" and "café" are found however they are typed
const normalize = (text: string): string =>
  text.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");

const COMPARE: Record<EntryFilter["sort"], (a: ListEntry, b: ListEntry) => number> = {
  name: () => 0,
  // Entries without a next payment last
  next: (a, b) => (a.nextPayment ?? "9999").localeCompare(b.nextPayment ?? "9999"),
  cost: (a, b) => getYearlyAmount(b.entry) - getYearlyAmount(a.entry),
};

function getYearlyAmount(entry: Subscription | Income): number {
  return entry.frequency === "once" ? entry.amount : getAnnualCost(entry);
}

/** Subscriptions and incomes that match the filter, in the chosen order; same values by name and start. */
export function getListEntries(
  subscriptions: Subscription[],
  incomes: Income[],
  { search, kind, status, sort }: EntryFilter,
  todayIso: string
): ListEntry[] {
  const words = normalize(search).split(/\s+/).filter(Boolean);
  const entries: ListEntry[] = [
    ...subscriptions.map((entry): ListEntry => ({ kind: "expense", entry, nextPayment: getNextPaymentDate(entry, todayIso) })),
    ...incomes.map((entry): ListEntry => ({ kind: "income", entry, nextPayment: getNextPaymentDate(entry, todayIso) })),
  ];

  return entries
    .filter((item) => {
      const text = normalize(`${item.entry.name} ${item.kind === "expense" ? item.entry.category ?? "" : ""}`);
      return (
        (kind === "all" || item.kind === kind) &&
        (status === "all" || (status === "active") === (item.nextPayment !== null)) &&
        words.every((word) => text.includes(word))
      );
    })
    .sort(
      (a, b) =>
        COMPARE[sort](a, b) ||
        a.entry.name.localeCompare(b.entry.name) ||
        b.entry.startDate.localeCompare(a.entry.startDate)
    );
}
