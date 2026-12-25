"use client";

import { useLoadedList } from "@/hooks/useLoadedList";
import {
  SubscriptionShare,
  ShareInput,
  getSharesOwnedByMe,
  createShare,
  deleteShare,
} from "@/lib/shares";

// Must keep a stable identity: a fresh [] per render would re-trigger the load effect forever.
const NO_SHARES: SubscriptionShare[] = [];

export function useShares(demoMode: boolean, mockShares: SubscriptionShare[] = NO_SHARES) {
  const {
    items: shares,
    setItems: setShares,
    loading,
    error,
    refresh,
  } = useLoadedList(demoMode, mockShares, getSharesOwnedByMe, "Failed to load sharing settings");

  const add = async (input: ShareInput): Promise<void> => {
    if (demoMode) {
      const now = new Date().toISOString();
      const id =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `demo-share-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      setShares((prev) =>
        [
          ...prev,
          {
            id,
            ownerUserId: "demo",
            viewerEmail: input.viewerEmail.trim().toLowerCase(),
            role: "viewer" as const,
            createdAt: now,
            updatedAt: now,
          },
        ].sort((a, b) => a.viewerEmail.localeCompare(b.viewerEmail))
      );
      return;
    }
    const created = await createShare(input);
    setShares((prev) => [...prev, created].sort((a, b) => a.viewerEmail.localeCompare(b.viewerEmail)));
  };

  const remove = async (id: string): Promise<void> => {
    if (!demoMode) {
      await deleteShare(id);
    }
    setShares((prev) => prev.filter((share) => share.id !== id));
  };

  return { shares, loading, error, refresh, add, remove };
}
