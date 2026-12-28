"use client";

import { useEffect, useState } from "react";
import {
  mockAccounts,
  mockCardPurchases,
  mockCreditCards,
  mockIncomes,
  mockSpendingLimits,
  mockSubscriptions,
} from "@/data/mock-subscriptions";
import { useAccounts } from "@/hooks/useAccounts";
import { useCardPurchases } from "@/hooks/useCardPurchases";
import { useCreditCards } from "@/hooks/useCreditCards";
import { useIncomes } from "@/hooks/useIncomes";
import { useSpendingLimits } from "@/hooks/useSpendingLimits";
import { useSubscriptions } from "@/hooks/useSubscriptions";
import { downloadBackup } from "@/lib/backup";
import { getOwnEntries } from "@/lib/ownership";
import { createClient } from "@/lib/supabase/client";

function useCurrentUserId(demoMode: boolean): string | null {
  const [signedInUserId, setSignedInUserId] = useState<string | null>(null);

  useEffect(() => {
    if (demoMode) {
      return;
    }
    // From the stored session, without a request that could fail. For display only: the database checks access itself.
    void createClient()
      .auth.getSession()
      .then(({ data }) => setSignedInUserId(data.session?.user.id ?? null));
  }, [demoMode]);

  return demoMode ? "demo" : signedInUserId;
}

/** All data of the user, and what concerns all of it: backup and reset. A new data type belongs into both. */
export function useStoredData(demoMode: boolean) {
  const currentUserId = useCurrentUserId(demoMode);
  const subscriptions = useSubscriptions(demoMode, mockSubscriptions, currentUserId);
  const incomes = useIncomes(demoMode, mockIncomes);
  const creditCards = useCreditCards(demoMode, mockCreditCards);
  const purchases = useCardPurchases(demoMode, mockCardPurchases);
  const limits = useSpendingLimits(demoMode, mockSpendingLimits);
  const accounts = useAccounts(demoMode, currentUserId, mockAccounts);
  const lists = [subscriptions, incomes, creditCards, purchases, limits];

  // Purchases, limits and accounts are never shared.
  const own = {
    subscriptions: getOwnEntries(subscriptions.subscriptions, currentUserId),
    incomes: getOwnEntries(incomes.incomes, currentUserId),
    creditCards: getOwnEntries(creditCards.creditCards, currentUserId),
    cardPurchases: purchases.purchases,
    spendingLimits: limits.limits,
    accounts: accounts.accounts,
  };

  // A list that failed to load would be missing from the backup, and survive a reset, without notice.
  const loadFailed = lists.some((list) => list.error);
  const isIncomplete = loadFailed || accounts.loading || lists.some((list) => list.loading);

  // The database deletes the purchases together with their card. Card first: it may be refused.
  const removeCard = async (cardId: string): Promise<void> => {
    await creditCards.remove(cardId);
    await purchases.removeAllOfCard(cardId);
  };

  const removeAll = async (): Promise<void> => {
    await Promise.all(own.subscriptions.map(({ id }) => subscriptions.remove(id)));
    await Promise.all(own.incomes.map(({ id }) => incomes.remove(id)));
    await Promise.all(own.creditCards.map(({ id }) => removeCard(id)));
    await purchases.removeAllOfCard(null);
    await Promise.all(own.spendingLimits.map(({ id }) => limits.remove(id)));
    accounts.replaceAll([]);
  };

  return {
    currentUserId,
    subscriptions,
    incomes,
    creditCards,
    purchases,
    limits,
    accounts,
    own,
    loadFailed,
    isIncomplete,
    /** Neither own nor shared entries */
    isEmpty:
      !isIncomplete &&
      subscriptions.subscriptions.length + incomes.incomes.length + creditCards.creditCards.length === 0 &&
      own.cardPurchases.length + own.spendingLimits.length === 0,
    removeCard,
    removeAll,
    backup: () => downloadBackup(own),
    refreshAll: () => Promise.all(lists.map((list) => list.refresh())),
  };
}
