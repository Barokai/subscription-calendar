import type { CardPurchase, CardPurchaseInput } from "@/lib/card-purchases";

/** Stored as text; the names shown are in the locale files (`purchaseCategories`). */
export const PURCHASE_CATEGORIES = [
  "groceries",
  "restaurants",
  "shopping",
  "home",
  "health",
  "transport",
  "travel",
  "leisure",
  "family",
  "kids",
  "digital",
  "fees",
  "cash",
  "other",
] as const;

export type PurchaseCategory = (typeof PURCHASE_CATEGORIES)[number];

interface CategoryRule {
  category: PurchaseCategory;
  /** Found anywhere, because statements cut and join words ("RESTAURAN", "Hotelbar") */
  parts?: string[];
  /** Whole words only ("spar" is not in "Sparkasse") */
  words?: string[];
}

/** The first match wins, so special terms come before general ones. */
const RULES: CategoryRule[] = [
  // Before the fees: insurers also pay money back
  { category: "health", parts: ["gesundheitskasse", "krankenkasse", "krankenversicherung", "health insurance", "kostenersatz"], words: ["ögk"] },
  { category: "fees", parts: ["entgelt", "gebühr", "gebuehr", "sparkasse", "versicherung", "insurance"], words: ["fee", "fees"] },
  { category: "cash", parts: ["behebung", "bankomat", "geldautomat", "cash withdrawal"], words: ["atm"] },
  { category: "transport", parts: ["garage", "parken", "parking", "parkhaus", "wipark", "car wash", "tankstelle", "turmoel", "westbahn", "asfinag", "öamtc", "taxi", "louis motor", "wiener linien", "infrastruktur", "fuel", "petrol", "train"], words: ["oebb", "öbb", "shell", "omv", "eni", "jet", "bp", "aral", "bolt", "uber", "uberpayment", "db", "aspit"] },
  { category: "health", parts: ["apotheke", "mrt", "pharmacy", "klinik", "hospital", "zahnarzt", "optik", "fielmann", "hair", "frisör", "frisoer", "friseur"], words: ["dr"] },
  { category: "kids", parts: ["volksschule", "mittelschule", "kindergarten", "klassenkasse", "jugendlager", "elternverein", "schulverein"], words: ["vs", "schule", "school", "bildung"] },
  { category: "travel", parts: ["hotel", "hilton", "resort", "booking.com", "airbnb", "airline", "ryanair", "austrian air", "camping", "hostel"] },
  { category: "home", parts: ["ikea", "xxxlutz", "möbel", "moebel", "flexispot", "gartenbau", "baumarkt", "hornbach", "bauhaus"], words: ["obi", "jysk", "lagerhaus", "tedi", "philipps"] },
  { category: "groceries", parts: ["interspar", "eurospar", "supermarkt", "supermarket", "fleischerei", "biohof", "asia market", "bäckerei", "baeckerei", "bakery", "backstu"], words: ["spar", "billa", "hofer", "lidl", "aldi", "penny", "rewe", "edeka", "unimarkt", "adeg", "nah", "market", "tesco"] },
  { category: "restaurants", parts: ["restaurant", "restauran", "ristor", "pizz", "burger", "mcdonald", "kebab", "doener", "döner", "imbiss", "cafe", "café", "coffee", "espresso", "segafredo", "starbucks", "dunkin", "wurst", "wuerst", "leberkas", "ramen", "noodle", "sushi", "losteria", "vapiano", "gastro", "eissalon", "bubbletea", "pivovar", "bräu", "braeu", "gasthaus", "gasthof", "lieferando", "foodora", "mjam", "selecta", "trattoria", "fries"], words: ["bar", "pub", "rest", "thai", "kfc", "subway", "nordsee", "gourmet"] },
  { category: "digital", parts: ["google", "apple.com", "github", "hetzner", "cloud", "teamviewer", "anthropic", "openai", "microsoft", "adobe", "netflix", "spotify", "debrid", "prime video", "disney", "yesss", "a1 telekom", "magenta"] },
  { category: "leisure", parts: ["cineplex", "megaplex", "kino", "cinema", "steam", "playstation", "nintendo", "xbox", "gaming", "instantgam", "tiergarten", "zoo", "museum", "theater", "ticket", "eventim", "weezevent", "karaoke", "prater", "autodrom", "badewelt", "therme", "sportunion", "fitness", "win2day", "lotto", "klassenlot", "lotterie", "comic", "golf"] },
  { category: "shopping", parts: ["amazon", "amzn", "zalando", "deichmann", "decathlon", "intersport", "hervis", "mueller", "müller", "pagro", "hugendubel", "thalia", "mediamarkt", "media markt", "klarna", "riverty", "takko", "new yorker", "newyorker", "ernsting", "primark", "tk maxx", "saturn", "alza", "willhaben", "ebay", "temu", "aliexpress", "bambulab", "parfum", "perfume", "tiger stores", "schuh", "textil", "sportspar", "crowdsupply", "bookshop"], words: ["dm", "bipa", "h m", "c a", "kik", "nkd", "zara", "jd", "shop", "store", "trafik"] },
  // Last, because gifts are also bought in shops
  { category: "family", words: ["geschenk", "gift", "geburtstag", "birthday"] },
];

/** Austrian banks put these before the name */
const BANK_LABEL = /^(zahlungsempfänger|empfänger|auftraggeber|verwendungszweck|zahlungsreferenz):\s*/i;

// "PAYPAL *STEAM GAMES", "SumUp *Bakery", "SP Shop" (Shopify)
const PAYMENT_SERVICE = /^(paypal|sumup|zettle|stripe|sq|sp|klarna)\b[\s*]+/i;
const NOT_A_NAME = /^(dankt|danke|sagt|fil\.?|filiale|gmbh|ag|kg|og|inc|ltd|mktp|de|at|a\.?s\.?|-+|\+)$/i;
const MERCHANTS: [RegExp, string][] = [
  [/amazon|amzn/i, "Amazon"],
  [/klarna bank/i, "Klarna"],
  [/paypal europe/i, "PayPal"],
  [/^(zahlungsempfänger: |empfänger: )?zalando/i, "Zalando"],
  [/^(zahlungsempfänger: |empfänger: )?riverty/i, "Riverty"],
  [/^(auftraggeber: )?generali\b/i, "Generali"],
  [/^(auftraggeber: )?österreichische gesundheitskasse/i, "ÖGK"],
  [/^prime video/i, "Prime Video"],
];

/** Between the recipient and the purpose of a bank payment */
export const PURPOSE_SEPARATOR = " · ";

export const getPayee = (description: string): string => description.split(PURPOSE_SEPARATOR)[0];

/** Name of the shop without branch, order number and payment service, so that its purchases can be put together. */
export function getMerchant(description: string): string {
  const known = MERCHANTS.find(([pattern]) => pattern.test(description));
  if (known) {
    return known[1];
  }
  const text = getPayee(description).replace(BANK_LABEL, "").replace(PAYMENT_SERVICE, "").trim();
  const words: string[] = [];
  for (const word of text.split(/[\s*,]+/)) {
    // Numbers belong to the branch or order, unless the name starts with them
    if (words.length > 0 && (/\d/.test(word) || NOT_A_NAME.test(word) || BANK_LABEL.test(word))) {
      break;
    }
    words.push(word);
  }
  // Long numbers are attached to some names, and cut names end with dots
  return words.join(" ").replace(/(?<=\D)\d{6,}$/, "").replace(/[\s.-]+$/, "") || description;
}

const getMerchantKey = (description: string): string => getMerchant(description).toLowerCase();

export const isSameMerchant = (a: string, b: string): boolean => getMerchantKey(a) === getMerchantKey(b);

export function guessPurchaseCategory(description: string): PurchaseCategory {
  const text = description.toLowerCase();
  // Spaces around every word; \b does not know umlauts
  const words = ` ${text.replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;
  const rule = RULES.find((r) =>
    r.parts?.some((part) => text.includes(part)) || r.words?.some((word) => words.includes(` ${word} `)));
  return rule?.category ?? "other";
}

/** The chosen category, otherwise a guess by the name of the shop. */
export function getPurchaseCategory(purchase: Pick<CardPurchase, "category" | "description">): PurchaseCategory {
  const chosen = PURCHASE_CATEGORIES.find((category) => category === purchase.category);
  return chosen ?? guessPurchaseCategory(purchase.description);
}

export function getPurchasesOfMerchant(purchases: CardPurchase[], description: string): CardPurchase[] {
  const key = getMerchantKey(description);
  return purchases.filter((purchase) => getMerchantKey(purchase.description) === key);
}

const COMPANY = /^(gmbh|mbh|ag|kg|og|eu|ltd|inc|llc|se|sa|srl|bank|versicherung(en)?|verein|gemeinde|stadt|amt|österreich(isch\p{L}*)?|austria|shop|store|dr|mag|the|und|and)$/iu;
const NAME_WORD = /^\p{Lu}[\p{L}'’-]+$/u;

/** Bank transfers with a purpose to what looks like first and last name. Doctors and companies are left out. */
export function isLikelyPerson({ creditCardId, description }: Pick<CardPurchase, "creditCardId" | "description">): boolean {
  if (creditCardId !== null || !description.includes(PURPOSE_SEPARATOR) || MERCHANTS.some(([pattern]) => pattern.test(description))) {
    return false;
  }
  const words = getPayee(description).replace(BANK_LABEL, "").replace(/\s(jun|sen|jr|sr)\.?$/i, "").trim().split(/\s+/);
  return (
    words.length >= 2 && words.length <= 3 &&
    words.every((word) => NAME_WORD.test(word) && !COMPANY.test(word.replace(/\.$/, "")))
  );
}

export interface UnassignedPerson {
  name: string;
  total: number;
  purchases: CardPurchase[];
}

/** People without a chosen category, highest totals first: only the user knows what these payments are. */
export function getUnassignedPeople(purchases: CardPurchase[]): UnassignedPerson[] {
  const people = new Map<string, UnassignedPerson>();
  purchases.filter((purchase) => purchase.category === null && isLikelyPerson(purchase)).forEach((purchase) => {
    const key = getMerchantKey(purchase.description);
    const person = people.get(key) ?? { name: getMerchant(purchase.description), total: 0, purchases: [] };
    people.set(key, { ...person, total: person.total + purchase.amount, purchases: [...person.purchases, purchase] });
  });
  return [...people.values()].sort((a, b) => Math.abs(b.total) - Math.abs(a.total));
}

/** New purchases get the category chosen for this shop, if it is the same for all its purchases so far. */
export function inheritCategories(inputs: CardPurchaseInput[], existing: CardPurchase[]): CardPurchaseInput[] {
  const chosen = new Map<string, string | null>();
  existing.forEach(({ description, category }) => {
    const key = getMerchantKey(description);
    chosen.set(key, chosen.has(key) && chosen.get(key) !== category ? null : category);
  });
  return inputs.map((input) => {
    const category = input.category ?? chosen.get(getMerchantKey(input.description));
    return category ? { ...input, category } : input;
  });
}

export interface CategorySpending {
  category: PurchaseCategory;
  total: number;
  /** Highest first */
  merchants: { name: string; total: number; count: number }[];
}

/** Purchases by category and shop, highest totals first. Refunds reduce the total of their shop. */
export function getCategorySpending(purchases: CardPurchase[]): CategorySpending[] {
  const categories = new Map<PurchaseCategory, Map<string, { name: string; total: number; count: number }>>();
  purchases.forEach((purchase) => {
    const category = getPurchaseCategory(purchase);
    const merchants = categories.get(category) ?? new Map();
    categories.set(category, merchants);
    const key = getMerchantKey(purchase.description);
    const merchant = merchants.get(key) ?? { name: getMerchant(purchase.description), total: 0, count: 0 };
    merchants.set(key, { ...merchant, total: merchant.total + purchase.amount, count: merchant.count + 1 });
  });
  return [...categories]
    .map(([category, merchants]) => ({
      category,
      total: [...merchants.values()].reduce((sum, merchant) => sum + merchant.total, 0),
      merchants: [...merchants.values()].sort((a, b) => b.total - a.total),
    }))
    .sort((a, b) => b.total - a.total);
}

export interface RefundTotals {
  spent: number;
  /** Positive */
  refunded: number;
}

export interface ShopRefunds extends RefundTotals {
  name: string;
  /** By card; null is the bank account */
  sources: (RefundTotals & { creditCardId: string | null })[];
}

/** Those who pay back more health costs than they charge, unlike doctors and pharmacies. */
export function getHealthInsurers(purchases: CardPurchase[]): Set<string> {
  const totals = new Map<string, number>();
  purchases.filter((purchase) => getPurchaseCategory(purchase) === "health").forEach(({ description, amount }) => {
    const name = getMerchant(description);
    totals.set(name, (totals.get(name) ?? 0) + amount);
  });
  return new Set([...totals].filter(([, total]) => total < 0).map(([name]) => name));
}

/** Shops that refunded something, highest refunds first, with what was spent there. */
export function getShopRefunds(purchases: CardPurchase[]): ShopRefunds[] {
  const shops = new Map<string, ShopRefunds>();
  // Shown on their own, see lib/health-refunds.ts
  const insurers = getHealthInsurers(purchases);
  purchases.forEach(({ description, creditCardId, amount }) => {
    const key = getMerchantKey(description);
    const shop = shops.get(key) ?? { name: getMerchant(description), spent: 0, refunded: 0, sources: [] };
    shops.set(key, shop);
    let source = shop.sources.find((entry) => entry.creditCardId === creditCardId);
    if (!source) {
      source = { creditCardId, spent: 0, refunded: 0 };
      shop.sources.push(source);
    }
    for (const totals of [shop, source]) {
      totals[amount < 0 ? "refunded" : "spent"] += Math.abs(amount);
    }
  });
  return [...shops.values()]
    .filter((shop) => shop.refunded > 0 && !insurers.has(shop.name))
    .map((shop) => ({ ...shop, sources: shop.sources.sort((a, b) => b.spent - a.spent) }))
    .sort((a, b) => b.refunded - a.refunded);
}
