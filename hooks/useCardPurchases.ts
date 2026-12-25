"use client";

import { useState, useEffect, useCallback } from "react";
import {
  CardPurchase,
  CardPurchaseInput,
  getCardPurchases,
  createCardPurchases,
  deleteCardPurchase,
  deletePurchasesOfCard,
} from "@/lib/card-purchases";

function buildDemoPurchase(input: CardPurchaseInput): CardPurchase {
  const now = new Date().toISOString();
  return { ...input, id: crypto.randomUUID(), userId: "demo", createdAt: now, updatedAt: now };
}

export function useCardPurchases(demoMode: boolean, mockData: CardPurchase[]) {
  const [purchases, setPurchases] = useState<CardPurchase[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (demoMode) {
      setPurchases(mockData);
      setLoading(false);
      setError(null);
      return;
    }

    try {
      setLoading(true);
      setError(null);
      setPurchases(await getCardPurchases());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load card purchases");
    } finally {
      setLoading(false);
    }
  }, [demoMode, mockData]);

  useEffect(() => {
    load();
  }, [load]);

  const addMany = async (inputs: CardPurchaseInput[]): Promise<void> => {
    if (demoMode) {
      setPurchases((prev) => [...prev, ...inputs.map(buildDemoPurchase)]);
      return;
    }
    await createCardPurchases(inputs);
    await load();
  };

  const remove = async (id: string): Promise<void> => {
    if (!demoMode) {
      await deleteCardPurchase(id);
    }
    setPurchases((prev) => prev.filter((purchase) => purchase.id !== id));
  };

  const removeAllOfCard = async (creditCardId: string): Promise<void> => {
    if (!demoMode) {
      await deletePurchasesOfCard(creditCardId);
    }
    setPurchases((prev) => prev.filter((purchase) => purchase.creditCardId !== creditCardId));
  };

  return { purchases, loading, error, refresh: load, addMany, remove, removeAllOfCard };
}
