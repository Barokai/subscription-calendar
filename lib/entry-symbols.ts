import { SYMBOL_PATHS, type SymbolName } from "@/lib/symbol-paths";

/** Category for income entries, which have none of their own */
export const INCOME_CATEGORY = "income";

interface SymbolRule {
  symbol: SymbolName;
  /** Found anywhere, because German compounds have no spaces ("Haushaltsversicherung") */
  parts?: string[];
  /** Whole words only ("auto" is not in "automatic") */
  words?: string[];
}

/** For names and categories, German and English. The first match wins, so special terms come first. */
const RULES: SymbolRule[] = [
  { symbol: "shield", parts: ["versicherung", "insurance", "rechtsschutz", "rechtschutz"] },
  { symbol: "bitcoin", parts: ["krypto", "crypto", "bitcoin", "ethereum"] },
  { symbol: "gift", parts: ["weihnacht", "urlaubsg", "christmas"], words: ["bonus", "geschenk", "gift"] },
  { symbol: "family", parts: ["familienbeihilfe", "kindergeld", "child benefit"] },
  { symbol: "card", parts: ["kreditkarte", "kartenentgelt", "credit card"] },
  { symbol: "chart", parts: ["nasdaq", "wertpapier", "aktien", "stocks"], words: ["etf", "fonds", "fund", "s p"] },
  { symbol: "piggy", parts: ["sparen", "sparplan", "bauspar", "savings"] },
  { symbol: "bank", parts: ["kontoführung", "kredit"], words: ["bank", "loan", "mortgage"] },
  { symbol: "cash", parts: ["gehalt", "salary", "abfertigung", "spesen", "taschengeld", "pension"], words: ["lohn", "wages", INCOME_CATEGORY] },
  { symbol: "food", parts: ["ausspeisung", "lebensmittel", "restaurant", "groceries"], words: ["mensa", "food", "lunch", "essen"] },
  { symbol: "bolt", parts: ["strom", "electricity", "energie", "energy"], words: ["gas"] },
  { symbol: "townHall", parts: ["gemeinde", "steuer"], words: ["tax", "taxes", "müll"] },
  { symbol: "water", parts: ["wasser", "water"], words: ["kanal"] },
  { symbol: "wifi", parts: ["internet", "glasfaser", "broadband"], words: ["wlan", "wifi"] },
  { symbol: "tv", parts: ["fernseh", "television", "rundfunk", "disney"], words: ["tv", "orf", "gis", "gez"] },
  { symbol: "phone", parts: ["handy", "telefon", "mobilfunk", "smartphone"], words: ["phone", "mobile", "sim", "yesss"] },
  { symbol: "wrench", parts: ["wartung", "reparatur", "maintenance", "repair", "therme"] },
  { symbol: "mountain", parts: ["alpenverein", "bergrettung"] },
  { symbol: "document", parts: ["office", "microsoft"] },
  { symbol: "download", parts: ["download", "rapidgator", "debrid"] },
  { symbol: "cart", parts: ["amazon", "shopping", "einkauf"] },
  { symbol: "gamepad", parts: ["nintendo", "xbox", "gaming", "spiele"], words: ["games"] },
  { symbol: "car", parts: ["leasing", "vignette", "reifen", "kfz", "parking", "tanken"], words: ["auto", "car", "öamtc", "adac"] },
  { symbol: "heart", parts: ["spende", "donation", "charity", "rotes kreuz", "red cross"] },
  { symbol: "dumbbell", parts: ["fitness"], words: ["gym"] },
  { symbol: "health", parts: ["gesundheit", "health", "apotheke", "pharmacy"] },
  { symbol: "child", parts: ["kindergarten", "childcare"], words: ["hort"] },
  { symbol: "group", parts: ["verein", "gewerkschaft", "mitglied"], words: ["club", "union", "membership"] },
  { symbol: "news", parts: ["zeitung", "nachrichten", "magazin"], words: ["news"] },
  { symbol: "music", parts: ["musik"], words: ["music"] },
  { symbol: "book", parts: ["bildung", "education", "schule"], words: ["school", "course", "kurs"] },
  { symbol: "travel", parts: ["reise", "urlaub", "travel"], words: ["vacation", "holiday"] },
  { symbol: "briefcase", parts: ["linkedin", "productivity", "produktivität", "freelance"] },
  { symbol: "cloud", parts: ["cloud", "storage", "speicher", "hosting", "backup"] },
  { symbol: "tv", parts: ["entertainment", "unterhaltung", "streaming"] },
  { symbol: "globe", parts: ["software", "domain"], words: ["accounts", "konten", "apps"] },
  { symbol: "bank", parts: ["finance", "finanz"] },
  { symbol: "home", parts: ["wohnung", "apartment"], words: ["haus", "house", "home", "haushalt", "wohnen"] },
  { symbol: "receipt", parts: ["utilities", "versorgung", "gebühr"], words: ["fee", "fees"] },
];

/** The category counts more than these: a rent can be for a car, and "Kids" can be their phone. */
const WEAK_RULES: SymbolRule[] = [
  { symbol: "home", words: ["miete", "rent"] },
  { symbol: "child", words: ["kinder", "children", "kids"] },
];

function matchRules(text: string, rules: SymbolRule[]): SymbolName | null {
  // Spaces around every word; \b does not know umlauts
  const normalized = ` ${text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;
  const rule = rules.find(({ parts, words }) =>
    parts?.some((part) => normalized.includes(part)) || words?.some((word) => normalized.includes(` ${word} `)));
  return rule?.symbol ?? null;
}

/** Symbol for an entry without a brand icon, by name first and then by category; null if nothing fits. */
export function getEntrySymbol(name: string, category?: string | null): SymbolName | null {
  return matchRules(name, RULES) ?? matchRules(category ?? "", [...RULES, ...WEAK_RULES]) ?? matchRules(name, WEAK_RULES);
}

export const getSymbolPath = (symbol: SymbolName): string => SYMBOL_PATHS[symbol];
