"use client";

import { useLoadedList } from "@/hooks/useLoadedList";
import {
  createSpendingLimit,
  deleteSpendingLimit,
  getSpendingLimits,
  updateSpendingLimit,
  type SpendingLimit,
  type SpendingLimitInput,
} from "@/lib/spending-limits";

function buildDemoLimit(input: SpendingLimitInput): SpendingLimit {
  const now = new Date().toISOString();
  return { ...input, id: crypto.randomUUID(), userId: "demo", createdAt: now, updatedAt: now };
}

export function useSpendingLimits(demoMode: boolean, mockData: SpendingLimit[]) {
  const {
    items: limits,
    setItems: setLimits,
    loading,
    error,
    refresh,
  } = useLoadedList(demoMode, mockData, getSpendingLimits, "Failed to load limits");

  const add = async (input: SpendingLimitInput): Promise<void> => {
    const created = demoMode ? buildDemoLimit(input) : await createSpendingLimit(input);
    setLimits((prev) => [...prev, created]);
  };

  const update = async (id: string, amount: number): Promise<void> => {
    if (!demoMode) {
      await updateSpendingLimit(id, amount);
    }
    setLimits((prev) => prev.map((limit) => (limit.id === id ? { ...limit, amount } : limit)));
  };

  const remove = async (id: string): Promise<void> => {
    if (!demoMode) {
      await deleteSpendingLimit(id);
    }
    setLimits((prev) => prev.filter((limit) => limit.id !== id));
  };

  return { limits, loading, error, refresh, add, update, remove };
}
