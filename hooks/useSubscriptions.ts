"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  Subscription,
  SubscriptionInput,
  getSubscriptions,
  createSubscription,
  updateSubscription,
  deleteSubscription,
} from "@/lib/subscriptions";
import {
  findOverlappingSubscriptionVersion,
  findSubscriptionWithSameStartDate,
  getPreviousIsoDate,
} from "@/lib/subscription-versioning";

export function useSubscriptions(
  demoMode: boolean,
  mockData: Subscription[],
  currentUserId: string | null
) {
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const subscriptionsRef = useRef<Subscription[]>([]);

  const load = useCallback(async () => {
    if (demoMode) {
      setSubscriptions(mockData);
      subscriptionsRef.current = mockData;
      setLoading(false);
      setError(null);
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const data = await getSubscriptions();
      setSubscriptions(data);
      subscriptionsRef.current = data;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load subscriptions");
    } finally {
      setLoading(false);
    }
  }, [demoMode, mockData]);

  useEffect(() => {
    load();
  }, [load]);

  const updateSubscriptionState = useCallback(
    (updater: (prev: Subscription[]) => Subscription[]) => {
      setSubscriptions((prev) => {
        const next = updater(prev);
        subscriptionsRef.current = next;
        return next;
      });
    },
    []
  );

  const buildDemoSubscription = useCallback((input: SubscriptionInput): Subscription => {
    const now = new Date().toISOString();
    const id =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `demo-${Date.now()}-${Math.random().toString(16).slice(2)}`;

    return {
      id,
      userId: "demo",
      name: input.name,
      amount: input.amount,
      currency: input.currency,
      frequency: input.frequency,
      paymentMethod: input.paymentMethod ?? "bank",
      creditCardId: input.paymentMethod === "credit_card" ? input.creditCardId ?? null : null,
      dayOfMonth: input.dayOfMonth,
      color: input.color ?? null,
      category: input.category ?? null,
      startDate: input.startDate,
      endDate: input.endDate ?? null,
      createdAt: now,
      updatedAt: now,
    };
  }, []);

  // `handled` holds the entries already written by the same import. Rows of one file are separate
  // subscriptions, so a row must not update or close an entry that belongs to another row.
  const addOne = async (newInput: SubscriptionInput, handled: Set<string>): Promise<void> => {
    let input = newInput;
    if (input.frequency === "once") {
      if (demoMode) {
        const created = buildDemoSubscription(input);
        handled.add(created.id);
        updateSubscriptionState((prev) =>
          [...prev, created].sort((a, b) => a.name.localeCompare(b.name))
        );
        return;
      }

      const created = await createSubscription(input);
      handled.add(created.id);
      updateSubscriptionState((prev) =>
        [...prev, created].sort((a, b) => a.name.localeCompare(b.name))
      );
      return;
    }

    const current = subscriptionsRef.current.filter(
      (subscription) =>
        currentUserId !== null && subscription.userId === currentUserId && !handled.has(subscription.id)
    );
    const sameStartVersion = findSubscriptionWithSameStartDate(current, input);

    if (sameStartVersion) {
      handled.add(sameStartVersion.id);
      // Bank imports have no category or color; keep what is already set.
      input = {
        ...input,
        category: input.category ?? sameStartVersion.category,
        color: input.color ?? sameStartVersion.color,
      };
      if (demoMode) {
        const now = new Date().toISOString();
        updateSubscriptionState((prev) =>
          prev.map((s) =>
            s.id === sameStartVersion.id
              ? {
                  ...s,
                  ...input,
                  paymentMethod: input.paymentMethod ?? s.paymentMethod,
                  creditCardId:
                    input.paymentMethod === "credit_card"
                      ? input.creditCardId ?? s.creditCardId
                      : input.paymentMethod === "bank"
                      ? null
                      : input.creditCardId !== undefined
                      ? input.creditCardId ?? null
                      : s.creditCardId,
                  color: input.color ?? null,
                  category: input.category ?? null,
                  endDate: input.endDate ?? null,
                  updatedAt: now,
                }
              : s
          )
        );
        return;
      }

      const updated = await updateSubscription(sameStartVersion.id, input);
      updateSubscriptionState((prev) =>
        prev.map((s) => (s.id === sameStartVersion.id ? updated : s))
      );
      return;
    }

    const overlappingVersion = findOverlappingSubscriptionVersion(current, input);
    let closedExisting: Subscription | null = null;

    if (overlappingVersion) {
      const autoEndDate = getPreviousIsoDate(input.startDate);
      if (autoEndDate && autoEndDate >= overlappingVersion.startDate) {
        handled.add(overlappingVersion.id);
        if (demoMode) {
          closedExisting = {
            ...overlappingVersion,
            endDate: autoEndDate,
            updatedAt: new Date().toISOString(),
          };
        } else {
          closedExisting = await updateSubscription(overlappingVersion.id, {
            endDate: autoEndDate,
          });
        }
      }
    }

    if (demoMode) {
      const created = buildDemoSubscription(input);
      handled.add(created.id);
      updateSubscriptionState((prev) => {
        const withClosed = closedExisting
          ? prev.map((s) => (s.id === closedExisting?.id ? closedExisting : s))
          : prev;
        return [...withClosed, created].sort((a, b) => a.name.localeCompare(b.name));
      });
      return;
    }

    const created = await createSubscription(input);
    handled.add(created.id);
    updateSubscriptionState((prev) => {
      const withClosed = closedExisting
        ? prev.map((s) => (s.id === closedExisting?.id ? closedExisting : s))
        : prev;
      return [...withClosed, created].sort((a, b) => a.name.localeCompare(b.name));
    });
  };

  const add = (input: SubscriptionInput): Promise<void> => addOne(input, new Set());

  const addMany = async (inputs: SubscriptionInput[]): Promise<void> => {
    const handled = new Set<string>();
    for (const input of inputs) {
      await addOne(input, handled);
    }
  };

  const update = async (id: string, input: Partial<SubscriptionInput>): Promise<void> => {
    if (demoMode) {
      const now = new Date().toISOString();
      updateSubscriptionState((prev) =>
        prev.map((s) =>
          s.id === id
            ? {
                ...s,
                ...input,
                paymentMethod: input.paymentMethod ?? s.paymentMethod,
                creditCardId:
                  input.paymentMethod === "credit_card"
                    ? input.creditCardId ?? s.creditCardId
                    : input.paymentMethod === "bank"
                    ? null
                    : input.creditCardId !== undefined
                    ? input.creditCardId ?? null
                    : s.creditCardId,
                color: input.color !== undefined ? input.color ?? null : s.color,
                category: input.category !== undefined ? input.category ?? null : s.category,
                endDate: input.endDate !== undefined ? input.endDate ?? null : s.endDate,
                updatedAt: now,
              }
            : s
        )
      );
      return;
    }

    const updated = await updateSubscription(id, input);
    updateSubscriptionState((prev) => prev.map((s) => (s.id === id ? updated : s)));
  };

  const remove = async (id: string): Promise<void> => {
    if (!demoMode) {
      await deleteSubscription(id);
    }
    updateSubscriptionState((prev) => prev.filter((s) => s.id !== id));
  };

  return { subscriptions, loading, error, refresh: load, add, addMany, update, remove };
}
