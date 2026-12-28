"use client";

import { useLoadedList } from "@/hooks/useLoadedList";
import { getOwnEntries } from "@/lib/ownership";
import { replaceEntry } from "@/lib/price-change";
import {
  type Subscription,
  type SubscriptionInput,
  applyInput,
  buildDemoSubscription,
  getSubscriptions,
  createSubscription,
  updateSubscription,
  deleteSubscription,
} from "@/lib/subscriptions";
import { planSave } from "@/lib/subscription-versioning";

export function useSubscriptions(
  demoMode: boolean,
  mockData: Subscription[],
  currentUserId: string | null
) {
  const {
    items: subscriptions,
    setItems: setSubscriptions,
    loading,
    error,
    loadedAt,
    refresh,
  } = useLoadedList(demoMode, mockData, getSubscriptions, "Failed to load subscriptions");

  const update = async (id: string, input: Partial<SubscriptionInput>): Promise<void> => {
    const updated = demoMode ? null : await updateSubscription(id, input);
    setSubscriptions((prev) => prev.map((s) => (s.id === id ? updated ?? applyInput(s, input) : s)));
  };

  const insert = async (input: SubscriptionInput): Promise<Subscription> => {
    const created = demoMode ? buildDemoSubscription(input) : await createSubscription(input);
    setSubscriptions((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
    return created;
  };

  /** Saves new entries one after the other. An entry with the same name may be updated or ended by them, see planSave(). */
  const save = async (inputs: SubscriptionInput[]): Promise<void> => {
    // Rows of one file are separate subscriptions, so each stored entry is changed by one of them at most.
    let stored = getOwnEntries(subscriptions, currentUserId);
    for (const input of inputs) {
      const plan = planSave(stored, input);
      if (plan.action === "create") {
        await insert(input);
        continue;
      }
      const { current } = plan;
      stored = stored.filter((s) => s !== current);
      if (plan.action === "update") {
        await update(current.id, plan.input);
      } else {
        await replaceEntry(
          (endDate) => update(current.id, { endDate }),
          { before: current.endDate, after: plan.endDate },
          () => insert(input)
        );
      }
    }
  };

  const add = (input: SubscriptionInput): Promise<void> => save([input]);

  /** Adds an entry next to all others, even if there are some with the same name. */
  const create = async (input: SubscriptionInput): Promise<void> => {
    await insert(input);
  };

  const remove = async (id: string): Promise<void> => {
    if (!demoMode) {
      await deleteSubscription(id);
    }
    setSubscriptions((prev) => prev.filter((s) => s.id !== id));
  };

  return { subscriptions, loading, error, loadedAt, refresh, add, create, addMany: save, update, remove };
}
