"use client";

import { getErrorText } from "@/lib/error-text";
import React, { useState } from "react";
import { Income, IncomeInput } from "@/lib/incomes";
import { getCurrencyOptions, normalizeCurrency } from "@/lib/exchange-rates";
import { getFrequencyLabel } from "@/lib/frequency-labels";
import { hasDayInterval, parseDayOfMonth } from "@/lib/frequency-utils";
import { getPriceChangeDate, saveEntry } from "@/lib/price-change";
import { formatISODate } from "./date-utils";
import { useI18n } from "@/lib/i18n";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import ModalBackdrop from "./modal-backdrop";
import PriceChangeChoice from "./PriceChangeChoice";

interface IncomeFormProps {
  /** Missing for a new one */
  income?: Income;
  isDarkMode: boolean;
  onAdd: (input: IncomeInput) => Promise<void>;
  onUpdate: (id: string, input: Partial<IncomeInput>) => Promise<void>;
  onSaved: () => void;
  onCancel: () => void;
}

const FREQUENCIES = ["monthly", "yearly", "quarterly", "biannually", "weekly"];

/** Add or edit an income. */
export default function IncomeForm({ income, isDarkMode, onAdd, onUpdate, onSaved, onCancel }: IncomeFormProps) {
  const { t } = useI18n();
  const [form, setForm] = useState<IncomeInput>(() => ({
    name: income?.name ?? "",
    amount: income?.amount ?? 0,
    currency: normalizeCurrency(income?.currency ?? "EUR"),
    frequency: !income || income.frequency === "once" ? "monthly" : income.frequency,
    dayOfMonth: income?.dayOfMonth ?? 1,
    startDate: income?.startDate ?? formatISODate(new Date()),
    endDate: income?.endDate ?? null,
  }));
  // As typed: the field must be allowed to be empty for a moment
  const [dayOfMonth, setDayOfMonth] = useState(String(form.dayOfMonth));
  const [isOneTime, setIsOneTime] = useState(income?.frequency === "once");
  const [changeFrom, setChangeFrom] = useState<string | null>(); // undefined: not touched
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEscapeKey(onCancel, true);

  const bg = isDarkMode ? "bg-gray-800 text-white" : "bg-white text-gray-800";
  const inputCls = `w-full px-3 py-2 rounded-md border text-sm ${
    isDarkMode
      ? "bg-gray-700 border-gray-600 text-white"
      : "bg-gray-50 border-gray-300 text-gray-900"
  }`;

  // Weekly payments repeat from the start date, so their day cannot be chosen separately.
  const followsStartDate = !isOneTime && hasDayInterval(form.frequency);
  const effectiveDay = followsStartDate ? form.startDate.slice(8, 10).replace(/^0/, "") : dayOfMonth;

  const suggestedChangeDate =
    income && !isOneTime && form.amount > 0 && form.amount !== income.amount
      ? getPriceChangeDate(income, formatISODate(new Date()))
      : null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) { setFormError(t.income.errorNameRequired); return; }
    if (!form.amount || form.amount <= 0) { setFormError(t.income.errorInvalidAmount); return; }
    const parsedDay = parseDayOfMonth(effectiveDay);
    if (parsedDay === null) { setFormError(t.income.errorInvalidDay); return; }

    try {
      setSaving(true);
      setFormError(null);
      const effectiveInput: IncomeInput = {
        ...form,
        frequency: isOneTime ? "once" : form.frequency,
        dayOfMonth: parsedDay,
        // Equal dates mark a one-time income, so clear the end date when it is no longer one.
        endDate: isOneTime ? form.startDate : form.endDate === form.startDate ? null : form.endDate,
      };
      if (income) {
        const from = suggestedChangeDate && (changeFrom === undefined ? suggestedChangeDate : changeFrom);
        await saveEntry(income, effectiveInput, from, {
          update: (input) => onUpdate(income.id, input),
          create: onAdd,
        });
      } else {
        await onAdd(effectiveInput);
      }
      onSaved();
    } catch (err) {
      setFormError(getErrorText(err, t.income.errorSaveFailed));
      setSaving(false);
    }
  }

  return (
    <ModalBackdrop onClose={onCancel} panelClassName="max-w-lg">
      <div className={`w-full p-6 ${bg}`} data-component="income-form">
        <h3 className="text-lg font-bold mb-4">{income ? t.income.editTitle : t.income.addTitle}</h3>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="incomeform-nameLabel" className="block text-sm font-medium mb-1">{t.income.nameLabel}</label>
            <input id="incomeform-nameLabel"
              className={inputCls}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder={t.income.namePlaceholder}
            />
          </div>
          <div className="flex gap-3">
            <div className="flex-1">
              <label htmlFor="incomeform-amountLabel" className="block text-sm font-medium mb-1">{t.income.amountLabel}</label>
              <input id="incomeform-amountLabel"
                type="number"
                min="0.01"
                step="0.01"
                className={inputCls}
                value={form.amount || ""}
                onChange={(e) => setForm({ ...form, amount: parseFloat(e.target.value) || 0 })}
              />
            </div>
            <div className="w-24">
              <label htmlFor="incomeform-currencyLabel" className="block text-sm font-medium mb-1">{t.income.currencyLabel}</label>
              <select id="incomeform-currencyLabel"
                className={inputCls}
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value })}
              >
                {getCurrencyOptions(form.currency).map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>
          {suggestedChangeDate && (
            <PriceChangeChoice
              fromDate={changeFrom === undefined ? suggestedChangeDate : changeFrom}
              suggestedDate={suggestedChangeDate}
              inputClassName={inputCls}
              onChange={setChangeFrom}
            />
          )}
          <div className="flex items-center justify-between">
            <label htmlFor="incomeform-oneTimeLabel" className="block text-sm font-medium">{t.income.oneTimeLabel}</label>
            <input id="incomeform-oneTimeLabel"
              type="checkbox"
              checked={isOneTime}
              onChange={(e) => setIsOneTime(e.target.checked)}
              className="h-4 w-4 accent-green-500"
            />
          </div>
          <p className="text-xs text-gray-600 dark:text-gray-400 -mt-2">{t.income.oneTimeHelp}</p>
          <div className="flex gap-3">
            <div className="flex-1">
              <label htmlFor="incomeform-frequencyLabel" className="block text-sm font-medium mb-1">{t.income.frequencyLabel}</label>
              <select id="incomeform-frequencyLabel"
                className={`${inputCls} ${isOneTime ? "opacity-60 cursor-not-allowed" : ""}`}
                value={isOneTime ? "once" : form.frequency}
                onChange={(e) => setForm({ ...form, frequency: e.target.value })}
                disabled={isOneTime}
              >
                {(isOneTime ? ["once"] : FREQUENCIES).map((frequency) => (
                  <option key={frequency} value={frequency}>{getFrequencyLabel(t, frequency)}</option>
                ))}
              </select>
            </div>
            <div className="flex-1">
              <label htmlFor="incomeform-dayOfMonthLabel" className="block text-sm font-medium mb-1">{t.income.dayOfMonthLabel}</label>
              <input id="incomeform-dayOfMonthLabel"
                type="number"
                min={1}
                max={31}
                className={`${inputCls} ${followsStartDate ? "opacity-60 cursor-not-allowed" : ""}`}
                value={effectiveDay}
                onChange={(e) => setDayOfMonth(e.target.value)}
                disabled={followsStartDate}
              />
            </div>
          </div>
          <div className="flex gap-3">
            <div className="flex-1">
              <label htmlFor="incomeform-startDateLabel" className="block text-sm font-medium mb-1">{t.income.startDateLabel}</label>
              <input id="incomeform-startDateLabel"
                type="date"
                className={inputCls}
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
              />
            </div>
            <div className="flex-1">
              <label htmlFor="incomeform-endDateLabel" className="block text-sm font-medium mb-1">{t.income.endDateLabel}</label>
              <input id="incomeform-endDateLabel"
                type="date"
                className={`${inputCls} ${isOneTime ? "opacity-60 cursor-not-allowed" : ""}`}
                value={isOneTime ? form.startDate : (form.endDate || "")}
                onChange={(e) => setForm({ ...form, endDate: e.target.value || null })}
                disabled={isOneTime}
              />
            </div>
          </div>
          {formError && <p className="text-red-600 dark:text-red-400 text-sm">{formError}</p>}
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onCancel}
              className="flex-1 py-2 rounded-md text-sm border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
            >
              {t.income.cancelButton}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 py-2 rounded-md text-sm bg-green-600 hover:bg-green-500 text-white font-medium transition-colors disabled:opacity-50"
            >
              {saving
                ? t.income.savingLabel
                : income
                ? t.income.saveButton
                : t.income.addSubmitButton}
            </button>
          </div>
        </form>
      </div>
    </ModalBackdrop>
  );
}
