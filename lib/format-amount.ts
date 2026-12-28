import { normalizeCurrency } from "@/lib/exchange-rates";

/** An amount of money for the user, in euros unless given otherwise. */
export function formatAmount(amount: number, locale: string, currency = "EUR", options: Intl.NumberFormatOptions = {}): string {
  return amount.toLocaleString(locale, { style: "currency", currency: normalizeCurrency(currency), ...options });
}
