"use client";

import { useI18n } from "@/lib/i18n";

interface PriceChangeChoiceProps {
  /** Day from which the new amount applies, or null for all payments */
  fromDate: string | null;
  /** Used when switching back from "all payments" */
  suggestedDate: string;
  inputClassName: string;
  onChange: (fromDate: string | null) => void;
}

/** Asks whether a new amount applies from a day on or was wrong all along. */
export default function PriceChangeChoice({ fromDate, suggestedDate, inputClassName, onChange }: PriceChangeChoiceProps) {
  const { t } = useI18n();

  return (
    <fieldset className="rounded-md border border-blue-500 p-3 space-y-2 text-sm">
      <legend className="px-1 text-xs font-medium">{t.priceChange.title}</legend>
      <div className="flex items-center gap-2 flex-wrap">
        <label className="flex items-center gap-2">
          <input
            type="radio"
            name="price-change"
            checked={fromDate !== null}
            onChange={() => onChange(suggestedDate)}
          />
          {t.priceChange.fromDate}
        </label>
        <input
          type="date"
          required={fromDate !== null}
          aria-label={t.priceChange.fromDate}
          className={`${inputClassName} !w-auto`}
          value={fromDate ?? suggestedDate}
          disabled={fromDate === null}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
      <label className="flex items-center gap-2">
        <input type="radio" name="price-change" checked={fromDate === null} onChange={() => onChange(null)} />
        {t.priceChange.allPayments}
      </label>
    </fieldset>
  );
}
