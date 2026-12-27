import type { CardPurchase, CardPurchaseInput } from "@/lib/card-purchases";
import {
  getMerchant,
  getMerchantKey,
  guessPurchaseCategory,
  isLikelyPerson,
  PURCHASE_CATEGORIES,
  PURPOSE_SEPARATOR,
  type PurchaseCategory,
} from "@/lib/purchase-categories";

/** Below this total in euros a shop is not worth a question. People are always asked for. */
const MIN_SHOP_TOTAL = 20;

/** Shorter names are too general to compare: "Post" is not "Post Office Bar" */
const MIN_SHARED_LETTERS = 5;

type Chosen = Map<string, PurchaseCategory>;

/** Category by shop or person, if the user chose the same one for all its purchases. */
function getChosenCategories(purchases: CardPurchase[]): Chosen {
  const byMerchant = new Map<string, Set<string | null>>();
  purchases.forEach(({ description, category }) => {
    const key = getMerchantKey(description);
    byMerchant.set(key, (byMerchant.get(key) ?? new Set()).add(category));
  });
  const chosen: Chosen = new Map();
  byMerchant.forEach((categories, key) => {
    const category = PURCHASE_CATEGORIES.find((name) => categories.has(name));
    if (categories.size === 1 && category) {
      chosen.set(key, category);
    }
  });
  return chosen;
}

function getOnly(categories: PurchaseCategory[]): PurchaseCategory | null {
  return new Set(categories).size === 1 ? categories[0] : null;
}

/** Statements name the same shop with and without its town: "Tasty" and "Tasty Linz". */
function findRelatedShop(description: string, chosen: Chosen): PurchaseCategory | null {
  const key = getMerchantKey(description);
  return getOnly([...chosen].filter(([other, category]) => {
    if (category === "other") {
      return false;
    }
    const [short, long] = other.length < key.length ? [other, key] : [key, other];
    return short.replace(/[^\p{L}]/gu, "").length >= MIN_SHARED_LETTERS && long.startsWith(`${short} `);
  }).map(([, category]) => category));
}

const getSurname = (description: string) =>
  getMerchantKey(description).replace(/\s(jun|sen|jr|sr)$/, "").split(" ").at(-1);

/** New purchases get the category chosen for their shop. Others with the same surname only make a suggestion. */
export function inheritCategories(inputs: CardPurchaseInput[], existing: CardPurchase[]): CardPurchaseInput[] {
  const chosen = getChosenCategories(existing);
  return inputs.map((input) => {
    const { description } = input;
    const isUnknown = guessPurchaseCategory(description) === "other" && !isLikelyPerson(input);
    const category =
      input.category ?? chosen.get(getMerchantKey(description)) ?? (isUnknown ? findRelatedShop(description, chosen) : null);
    return category ? { ...input, category } : input;
  });
}

export interface CategoryQuestion {
  name: string;
  /** Purposes of the payments, or empty */
  details: string;
  total: number;
  ids: string[];
  suggestion: PurchaseCategory | null;
}

/**
 * What the app cannot assign by itself: people, and shops that no rule knows. Highest totals first.
 * Amounts must be in euros. Any choice answers the question, "other" as well.
 */
export function getCategoryQuestions(purchases: CardPurchase[]): CategoryQuestion[] {
  const groups = new Map<string, CardPurchase[]>();
  purchases.forEach((purchase) => {
    if (purchase.category === null && (isLikelyPerson(purchase) || guessPurchaseCategory(purchase.description) === "other")) {
      const key = getMerchantKey(purchase.description);
      groups.set(key, [...(groups.get(key) ?? []), purchase]);
    }
  });
  if (groups.size === 0) {
    return [];
  }

  const chosen = getChosenCategories(purchases);
  const chosenBySurname = new Map<string | undefined, PurchaseCategory[]>();
  purchases.filter(isLikelyPerson).forEach(({ description }) => {
    const category = chosen.get(getMerchantKey(description));
    if (category) {
      const surname = getSurname(description);
      chosenBySurname.set(surname, [...(chosenBySurname.get(surname) ?? []), category]);
    }
  });

  return [...groups.values()]
    .map((group) => {
      const { description } = group[0];
      const isPerson = group.some(isLikelyPerson);
      const purposes = group.map((purchase) => purchase.description.split(PURPOSE_SEPARATOR).slice(1).join(PURPOSE_SEPARATOR));
      // Without the name, because surnames can be shops as well
      const guess = getOnly(purposes.map(guessPurchaseCategory));
      const suggestion = isPerson
        ? getOnly(chosenBySurname.get(getSurname(description)) ?? []) ?? guess
        : findRelatedShop(description, chosen);
      return {
        isPerson,
        question: {
          name: getMerchant(description),
          details: [...new Set(purposes.filter(Boolean))].join(", "),
          total: group.reduce((sum, { amount }) => sum + amount, 0),
          ids: group.map(({ id }) => id),
          suggestion: suggestion === "other" ? null : suggestion,
        },
      };
    })
    .filter(({ isPerson, question }) => isPerson || Math.abs(question.total) >= MIN_SHOP_TOTAL)
    .map(({ question }) => question)
    .sort((a, b) => Math.abs(b.total) - Math.abs(a.total));
}
