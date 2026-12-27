"use client";

import { useCallback, useEffect, useState } from "react";
import {
  getAccountsStorageKey,
  parseStoredAccounts,
  type Account,
  type AccountInput,
  type StoredAccounts,
} from "@/lib/accounts";

function read(userId: string): StoredAccounts {
  try {
    return parseStoredAccounts(localStorage.getItem(getAccountsStorageKey(userId)));
  } catch {
    // Storage is blocked
    return parseStoredAccounts(null);
  }
}

/** Accounts are kept in this browser only. Saving throws if the browser refuses it. */
export function useAccounts(demoMode: boolean, userId: string | null, mockData: Account[]) {
  const owner = demoMode ? "demo" : userId;
  const load = (): StoredAccounts =>
    demoMode ? { accounts: mockData, skipped: false } : userId ? read(userId) : { accounts: [], skipped: false };
  const [state, setState] = useState(load);

  // Start over in the same render, so that accounts of different users never mix
  const [previousOwner, setPreviousOwner] = useState(owner);
  if (owner !== previousOwner) {
    setPreviousOwner(owner);
    setState(load());
  }

  // Changes in another tab: saving here must not bring back the old amounts
  useEffect(() => {
    if (demoMode || !userId) {
      return;
    }
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === getAccountsStorageKey(userId)) {
        setState(read(userId));
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [demoMode, userId]);

  const save = useCallback(
    (next: StoredAccounts): void => {
      if (!demoMode) {
        if (!userId) {
          throw new Error("Not authenticated.");
        }
        const key = getAccountsStorageKey(userId);
        if (next.accounts.length === 0 && !next.skipped) {
          localStorage.removeItem(key);
        } else {
          localStorage.setItem(key, JSON.stringify(next));
        }
      }
      setState(next);
    },
    [demoMode, userId]
  );

  const { accounts, skipped } = state;
  return {
    accounts,
    skipped,
    loading: owner === null,
    add: (inputs: AccountInput[]) =>
      save({ accounts: [...accounts, ...inputs.map((input) => ({ ...input, id: crypto.randomUUID() }))], skipped }),
    update: (id: string, input: AccountInput) =>
      save({ accounts: accounts.map((account) => (account.id === id ? { ...input, id } : account)), skipped }),
    remove: (id: string) => save({ accounts: accounts.filter((account) => account.id !== id), skipped }),
    replaceAll: (next: Account[]) => save({ accounts: next, skipped: false }),
    setSkipped: (value: boolean) => save({ accounts, skipped: value }),
  };
}
