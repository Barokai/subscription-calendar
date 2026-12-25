"use client";

import { useLoadedList } from "@/hooks/useLoadedList";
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
  const {
    items: purchases,
    setItems: setPurchases,
    loading,
    error,
    refresh,
  } = useLoadedList(demoMode, mockData, getCardPurchases, "Failed to load card purchases");

  const addMany = async (inputs: CardPurchaseInput[]): Promise<void> => {
    if (demoMode) {
      setPurchases((prev) => [...prev, ...inputs.map(buildDemoPurchase)]);
      return;
    }
    await createCardPurchases(inputs);
    await refresh();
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

  return { purchases, loading, error, refresh, addMany, remove, removeAllOfCard };
}
