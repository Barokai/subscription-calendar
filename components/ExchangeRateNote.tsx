"use client";

import { formatIsoDate } from "@/lib/dates";
import type { ExchangeRates } from "@/lib/exchange-rates";
import { useI18n } from "@/lib/i18n";

interface ExchangeRateNoteProps {
  /** Currencies in use other than the euro */
  currencies: string[];
  rates: ExchangeRates | null;
  failed: boolean;
  isDarkMode: boolean;
  userLocale: string;
}

/** Says at which rates the totals were converted, and what is missing in them. */
export default function ExchangeRateNote({ currencies, rates, failed, isDarkMode, userLocale }: ExchangeRateNoteProps) {
  const { t, tpl } = useI18n();
  if (currencies.length === 0 || (!rates && !failed)) {
    return null;
  }

  const converted = currencies.filter((currency) => rates?.rates[currency]);
  const missing = currencies.filter((currency) => !rates?.rates[currency]);

  return (
    <div className="mb-4 space-y-1 text-xs" data-component="exchange-rate-note">
      {rates && converted.length > 0 && (
        <p className={isDarkMode ? "text-gray-400" : "text-gray-600"}>
          {tpl(t.calendar.ratesUsed, {
            date: formatIsoDate(rates.date, userLocale),
            rates: converted
              .map((c) => `1 € = ${rates.rates[c].toLocaleString(userLocale, { maximumFractionDigits: 4 })} ${c}`)
              .join(", "),
          })}
        </p>
      )}
      {missing.length > 0 && (
        <p className={isDarkMode ? "text-amber-300" : "text-amber-700"}>
          ⚠️ {tpl(t.calendar.ratesMissing, { currencies: missing.join(", ") })}
        </p>
      )}
    </div>
  );
}
