"use client";

import { inheritCategories } from "@/lib/purchase-categories";
import { useLoadedList } from "@/hooks/useLoadedList";
import {
  CardPurchase,
  CardPurchaseInput,
  getCardPurchases,
  createCardPurchases,
  deleteCardPurchase,
  deletePurchasesOfCard,
  updatePurchaseCategory,
} from "@/lib/card-purchases";

function buildDemoPurchase(input: CardPurchaseInput): CardPurchase {
  const now = new Date().toISOString();
  return { ...input, category: input.category ?? null, id: crypto.randomUUID(), userId: "demo", createdAt: now, updatedAt: now };
}

export function useCardPurchases(demoMode: boolean, mockData: CardPurchase[]) {
  const {
    items: purchases,
    setItems: setPurchases,
    loading,
    error,
    refresh,
  } = useLoadedList(demoMode, mockData, getCardPurchases, "Failed to load card purchases");

  const addMany = async (newInputs: CardPurchaseInput[]): Promise<void> => {
    const inputs = inheritCategories(newInputs, purchases);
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

  const setCategory = async (ids: string[], category: string): Promise<void> => {
    if (!demoMode) {
      await updatePurchaseCategory(ids, category);
    }
    setPurchases((prev) => prev.map((purchase) => (ids.includes(purchase.id) ? { ...purchase, category } : purchase)));
  };

  const removeAllOfCard = async (creditCardId: string | null): Promise<void> => {
    if (!demoMode) {
      await deletePurchasesOfCard(creditCardId);
    }
    setPurchases((prev) => prev.filter((purchase) => purchase.creditCardId !== creditCardId));
  };

  return { purchases, loading, error, refresh, addMany, remove, setCategory, removeAllOfCard };
}
