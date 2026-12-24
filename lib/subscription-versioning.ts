import { Subscription, SubscriptionInput } from "@/lib/subscriptions";

function normalizeName(name: string): string {
  return name.trim().toLowerCase();
}

export function getPreviousIsoDate(isoDate: string): string | null {
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  parsed.setUTCDate(parsed.getUTCDate() - 1);
  const year = parsed.getUTCFullYear();
  const month = String(parsed.getUTCMonth() + 1).padStart(2, "0");
  const day = String(parsed.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function normalizeCategory(category: string | null | undefined): string {
  return category?.trim().toLowerCase() ?? "";
}

/**
 * Entries that describe the same subscription: same name, and not in different categories.
 * An entry without a category matches any category, unless that would be ambiguous.
 */
export function findMatchingSubscriptions(
  subscriptions: Subscription[],
  input: Pick<SubscriptionInput, "name" | "category">
): Subscription[] {
  const name = normalizeName(input.name);
  const category = normalizeCategory(input.category);
  const sameName = subscriptions.filter((s) => normalizeName(s.name) === name);

  const sameCategory = sameName.filter((s) => normalizeCategory(s.category) === category);
  if (sameCategory.length > 0) {
    return sameCategory;
  }
  if (category) {
    return sameName.filter((s) => !normalizeCategory(s.category));
  }
  const categories = new Set(sameName.map((s) => normalizeCategory(s.category)));
  return categories.size === 1 ? sameName : [];
}

export function findSubscriptionWithSameStartDate(
  subscriptions: Subscription[],
  input: SubscriptionInput
): Subscription | null {
  return (
    findMatchingSubscriptions(subscriptions, input).find((s) => s.startDate === input.startDate) ?? null
  );
}

export function findOverlappingSubscriptionVersion(
  subscriptions: Subscription[],
  input: SubscriptionInput
): Subscription | null {
  const candidates = findMatchingSubscriptions(subscriptions, input).filter((s) => {
    if (s.startDate > input.startDate) {
      return false;
    }

    return s.endDate === null || s.endDate >= input.startDate;
  });

  if (candidates.length === 0) {
    return null;
  }

  candidates.sort((a, b) => b.startDate.localeCompare(a.startDate));
  return candidates[0];
}
