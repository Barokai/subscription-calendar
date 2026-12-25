// Totals are always in euros. Entries keep their own currency; only copies for totals are converted.

export interface ExchangeRates {
  /** Day of the rates (YYYY-MM-DD) */
  date: string;
  /** Units of a currency per euro, e.g. { USD: 1.07 } */
  rates: Record<string, number>;
}

interface Amount {
  amount: number;
  currency: string;
}

/** Choices in the forms */
const CURRENCIES = ["EUR", "USD", "GBP", "CHF", "JPY", "CAD", "AUD"];

const SYMBOLS: Record<string, string> = { "": "EUR", "€": "EUR", $: "USD", "£": "GBP", "¥": "JPY" };

export function normalizeCurrency(currency: string): string {
  const code = currency.trim().toUpperCase();
  return SYMBOLS[code] ?? code;
}

/** The choices, and the current currency if it is another one, e.g. from a restored backup. */
export function getCurrencyOptions(current: string): string[] {
  return CURRENCIES.includes(current) ? CURRENCIES : [...CURRENCIES, current];
}

/** Reads the daily reference rates of the European Central Bank (eurofxref-daily.xml). */
export function parseEcbRates(xml: string): ExchangeRates | null {
  const date = xml.match(/time=['"](\d{4}-\d{2}-\d{2})['"]/)?.[1];
  const rates: Record<string, number> = {};
  for (const [, currency, rate] of xml.matchAll(/currency=['"]([A-Z]{3})['"]\s+rate=['"]([\d.]+)['"]/g)) {
    if (Number(rate) > 0) {
      rates[currency] = Number(rate);
    }
  }
  return date && Object.keys(rates).length > 0 ? { date, rates } : null;
}

/** Null if there is no rate for the currency. */
function toEuro({ amount, currency }: Amount, rates: ExchangeRates | null): number | null {
  const code = normalizeCurrency(currency);
  if (code === "EUR") {
    return amount;
  }
  const rate = rates?.rates[code];
  return rate ? amount / rate : null;
}

/** Entries with their amount in euros. Those without a rate are left out rather than counted as euros. */
export function convertToEuro<T extends Amount>(entries: T[], rates: ExchangeRates | null): T[] {
  return entries.flatMap((entry) => {
    const amount = toEuro(entry, rates);
    return amount === null ? [] : [{ ...entry, amount, currency: "EUR" }];
  });
}

export function sumInEuro(entries: Amount[], rates: ExchangeRates | null): number {
  return entries.reduce((sum, entry) => sum + (toEuro(entry, rates) ?? 0), 0);
}

/** Currencies other than the euro, sorted. */
export function getForeignCurrencies(entries: Amount[]): string[] {
  return [...new Set(entries.map((entry) => normalizeCurrency(entry.currency)))].filter((c) => c !== "EUR").sort();
}
