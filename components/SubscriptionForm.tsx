"use client";

import { getErrorText } from "@/lib/error-text";
import React, { useState } from "react";
import { Subscription, SubscriptionInput } from "@/lib/subscriptions";
import { getCurrencyOptions, normalizeCurrency } from "@/lib/exchange-rates";
import { CreditCard } from "@/lib/credit-cards";
import { renderSubscriptionIcon } from "./icon-utils";
import { hasDayInterval, parseDayOfMonth } from "@/lib/frequency-utils";
import { useI18n } from "@/lib/i18n";
import { getPriceChangeDate } from "@/lib/price-change";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { formatISODate } from "./date-utils";
import ModalBackdrop from "./modal-backdrop";
import PriceChangeChoice from "./PriceChangeChoice";


interface SubscriptionFormProps {
  isDarkMode: boolean;
  subscription?: Subscription;
  creditCards: CreditCard[];
  /** `changeFrom`: the day from which the new amount applies, null for all payments */
  onSave: (input: SubscriptionInput, changeFrom: string | null) => Promise<void>;
  onCancel: () => void;
}

const SubscriptionForm: React.FC<SubscriptionFormProps> = ({
  isDarkMode,
  subscription,
  creditCards,
  onSave,
  onCancel,
}) => {
  const { t } = useI18n();
  const isEdit = !!subscription;

  const FREQUENCIES = [
    { value: "monthly", label: t.subscriptionForm.frequencyMonthly },
    { value: "yearly", label: t.subscriptionForm.frequencyYearly },
    { value: "quarterly", label: t.subscriptionForm.frequencyQuarterly },
    { value: "biannually", label: t.subscriptionForm.frequencyBiannually },
    { value: "weekly", label: t.subscriptionForm.frequencyWeekly },
  ];
  const CATEGORIES = [
    t.subscriptionForm.categoryEntertainment,
    t.subscriptionForm.categoryMusic,
    t.subscriptionForm.categoryProductivity,
    t.subscriptionForm.categoryStorage,
    t.subscriptionForm.categoryGaming,
    t.subscriptionForm.categoryNewsMedia,
    t.subscriptionForm.categoryHealthFitness,
    t.subscriptionForm.categoryFinance,
    t.subscriptionForm.categoryEducation,
    t.subscriptionForm.categoryShopping,
    t.subscriptionForm.categoryUtilities,
    t.subscriptionForm.categorySoftware,
    t.subscriptionForm.categoryOther,
  ];

  const [name, setName] = useState(subscription?.name ?? "");
  const [amount, setAmount] = useState(subscription?.amount?.toString() ?? "");
  const [currency, setCurrency] = useState(normalizeCurrency(subscription?.currency ?? "EUR"));
  const [frequency, setFrequency] = useState(subscription?.frequency ?? "monthly");
  const [isOneTime, setIsOneTime] = useState(subscription?.frequency === "once");
  const [paymentMethod, setPaymentMethod] = useState<"bank" | "credit_card">(subscription?.paymentMethod ?? "bank");
  const [creditCardId, setCreditCardId] = useState(subscription?.creditCardId ?? "");
  const [dayOfMonth, setDayOfMonth] = useState(subscription?.dayOfMonth?.toString() ?? "1");

  // If the stored category isn't in the predefined list it's a custom value
  const initialCategoryValue = subscription?.category ?? "";
  const initialIsCustomCategory = initialCategoryValue !== "" && !CATEGORIES.includes(initialCategoryValue);
  const [category, setCategory] = useState(initialIsCustomCategory ? "__custom__" : initialCategoryValue);
  const [customCategory, setCustomCategory] = useState(initialIsCustomCategory ? initialCategoryValue : "");
  const [startDate, setStartDate] = useState(subscription?.startDate ?? formatISODate(new Date()));
  const [endDate, setEndDate] = useState(subscription?.endDate ?? "");
  const [color, setColor] = useState(subscription?.color ?? "");
  const [changeFrom, setChangeFrom] = useState<string | null>(); // undefined: not touched
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Weekly payments repeat from the start date, so their day cannot be chosen separately.
  const followsStartDate = !isOneTime && hasDayInterval(frequency);
  const effectiveDay = followsStartDate ? String(Number(startDate.slice(8, 10)) || "") : dayOfMonth;

  const suggestedChangeDate =
    subscription && !isOneTime && parseFloat(amount) > 0 && parseFloat(amount) !== subscription.amount
      ? getPriceChangeDate(subscription, formatISODate(new Date()))
      : null;

  const isCustomCategory = category === "__custom__";
  const effectiveCategory = isCustomCategory ? customCategory : category;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedAmount = parseFloat(amount);
    if (!name.trim()) { setError(t.subscriptionForm.errorNameRequired); return; }
    if (isNaN(parsedAmount) || parsedAmount <= 0) { setError(t.subscriptionForm.errorInvalidAmount); return; }
    const parsedDay = parseDayOfMonth(effectiveDay);
    if (parsedDay === null) { setError(t.subscriptionForm.errorInvalidDay); return; }

    const effectiveFrequency = isOneTime ? "once" : frequency;
    const effectiveEndDate = isOneTime ? startDate : (endDate || null);
    const effectiveCreditCardId = paymentMethod === "credit_card" ? creditCardId || null : null;
    if (paymentMethod === "credit_card" && !effectiveCreditCardId) {
      setError(t.subscriptionForm.errorCreditCardRequired);
      return;
    }

    setSaving(true);
    try {
      await onSave({
        name: name.trim(),
        amount: parsedAmount,
        currency,
        frequency: effectiveFrequency,
        paymentMethod,
        creditCardId: effectiveCreditCardId,
        dayOfMonth: parsedDay,
        category: effectiveCategory || null,
        startDate,
        endDate: effectiveEndDate,
        color: color || null,
      }, suggestedChangeDate && (changeFrom === undefined ? suggestedChangeDate : changeFrom));
    } catch (err) {
      setError(getErrorText(err, t.subscriptionForm.errorSaveFailed));
      setSaving(false);
    }
  };

  const bg = isDarkMode ? "bg-gray-800 text-white" : "bg-white text-gray-800";
  const inputCls = `w-full px-3 py-2 rounded-md border text-sm ${isDarkMode ? "bg-gray-800 border-gray-600 text-white placeholder-gray-500" : "bg-gray-50 border-gray-300 text-gray-900"}`;
  const labelCls = "block text-xs font-medium mb-1 text-gray-600 dark:text-gray-400";

  useEscapeKey(onCancel, true);

  return (
    <ModalBackdrop onClose={onCancel} panelClassName="max-w-lg">
      <div className={`w-full p-5 ${bg}`} data-component="subscription-form">
        <div className="flex items-center mb-4">
          {name && (
            <div className="w-8 h-8 mr-3 flex-shrink-0">
              {renderSubscriptionIcon(name, color || null, "w-full h-full", effectiveCategory)}
            </div>
          )}
          <h2 className="text-lg font-bold flex-1">{isEdit ? t.subscriptionForm.editTitle : t.subscriptionForm.addTitle}</h2>
          <button type="button" aria-label={t.subscriptionForm.closeButton} onClick={onCancel} className="text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200 ml-2">✕</button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {/* Name */}
          <div>
            <label htmlFor="subscriptionform-nameLabel" className={labelCls}>{t.subscriptionForm.nameLabel}</label>
            <input id="subscriptionform-nameLabel"
              className={inputCls}
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder={t.subscriptionForm.namePlaceholder}
              autoFocus
            />
          </div>

          {/* Amount + Currency */}
          <div className="flex gap-2">
            <div className="flex-1">
              <label htmlFor="subscriptionform-amountLabel" className={labelCls}>{t.subscriptionForm.amountLabel}</label>
              <input id="subscriptionform-amountLabel"
                className={inputCls}
                type="number"
                step="0.01"
                min="0"
                value={amount}
                onChange={e => setAmount(e.target.value)}
                placeholder={t.subscriptionForm.amountPlaceholder}
              />
            </div>
            <div className="w-24">
              <label htmlFor="subscriptionform-currencyLabel" className={labelCls}>{t.subscriptionForm.currencyLabel}</label>
              <select id="subscriptionform-currencyLabel" className={inputCls} value={currency} onChange={e => setCurrency(e.target.value)}>
                {getCurrencyOptions(currency).map(c => <option key={c} value={c}>{c}</option>)}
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

          {/* One-time toggle */}
          <div className="flex items-center justify-between py-1 gap-3">
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium">{t.subscriptionForm.oneTimeLabel}</p>
              <p className="text-xs text-gray-600 dark:text-gray-400 leading-snug">{t.subscriptionForm.oneTimeHelp}</p>
            </div>
            <button
              type="button"
              onClick={() => setIsOneTime(!isOneTime)}
              className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors ${
                isOneTime ? "bg-blue-600" : "bg-gray-600"
              }`}
              aria-checked={isOneTime}
              role="switch"
              aria-label={t.subscriptionForm.oneTimeLabel}
            >
              <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                isOneTime ? "translate-x-6" : "translate-x-1"
              }`} />
            </button>
          </div>

          {/* Frequency + Day of month */}
          <div className="flex gap-2">
            <div className="flex-1">
              <label htmlFor="subscriptionform-frequencyLabel" className={labelCls}>{t.subscriptionForm.frequencyLabel}</label>
              <select id="subscriptionform-frequencyLabel"
                className={`${inputCls} ${isOneTime ? "opacity-60 cursor-not-allowed" : ""}`}
                value={isOneTime ? "once" : frequency}
                onChange={e => setFrequency(e.target.value)}
                disabled={isOneTime}
              >
                {isOneTime ? (
                  <option value="once">{t.subscriptionForm.frequencyOnce}</option>
                ) : (
                  FREQUENCIES.map(f => <option key={f.value} value={f.value}>{f.label}</option>)
                )}
              </select>
            </div>
            <div className="w-24">
              <label htmlFor="subscriptionform-dayOfMonthLabel" className={labelCls}>{t.subscriptionForm.dayOfMonthLabel}</label>
              <input id="subscriptionform-dayOfMonthLabel"
                className={`${inputCls} ${followsStartDate ? "opacity-60 cursor-not-allowed" : ""}`}
                type="number"
                min="1"
                max="31"
                value={effectiveDay}
                onChange={e => setDayOfMonth(e.target.value)}
                disabled={followsStartDate}
              />
            </div>
          </div>

          {/* Payment method + Credit card — own row */}
          <div className="flex gap-2">
            <div className="flex-1">
              <label htmlFor="subscriptionform-paymentMethodLabel" className={labelCls}>{t.subscriptionForm.paymentMethodLabel}</label>
              <select id="subscriptionform-paymentMethodLabel"
                className={inputCls}
                value={paymentMethod}
                onChange={(e) => {
                  const nextMethod = e.target.value as "bank" | "credit_card";
                  setPaymentMethod(nextMethod);
                  if (nextMethod === "bank") {setCreditCardId("");}
                }}
              >
                <option value="bank">{t.subscriptionForm.paymentMethodBank}</option>
                <option value="credit_card">{t.subscriptionForm.paymentMethodCreditCard}</option>
              </select>
            </div>
            <div className="flex-1">
              <label htmlFor="subscriptionform-creditCardLabel" className={labelCls}>{t.subscriptionForm.creditCardLabel}</label>
              <select id="subscriptionform-creditCardLabel"
                className={`${inputCls} ${paymentMethod !== "credit_card" ? "opacity-60 cursor-not-allowed" : ""}`}
                value={paymentMethod === "credit_card" ? creditCardId : ""}
                onChange={(e) => setCreditCardId(e.target.value)}
                disabled={paymentMethod !== "credit_card"}
              >
                <option value="">{t.subscriptionForm.creditCardPlaceholder}</option>
                {creditCards.map((card) => (
                  <option key={card.id} value={card.id}>{card.name}</option>
                ))}
              </select>
            </div>
          </div>
          {paymentMethod === "credit_card" && creditCards.length === 0 && (
            <p className="text-xs text-amber-700 dark:text-amber-400 -mt-1">{t.subscriptionForm.noCreditCardsHint}</p>
          )}

          {/* Category */}
          <div>
            <label htmlFor="subscriptionform-categoryLabel" className={labelCls}>{t.subscriptionForm.categoryLabel}</label>
            <select id="subscriptionform-categoryLabel"
              className={inputCls}
              value={isCustomCategory ? "__custom__" : category}
              onChange={e => setCategory(e.target.value)}
            >
              <option value="">{t.subscriptionForm.categoryPlaceholder}</option>
              {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              <option value="__custom__">{t.subscriptionForm.customCategoryOption}</option>
            </select>
            {isCustomCategory && (
              <input
                className={`${inputCls} mt-1`}
                value={customCategory}
                onChange={e => setCustomCategory(e.target.value)}
                placeholder={t.subscriptionForm.customCategoryPlaceholder}
                aria-label={t.subscriptionForm.customCategoryPlaceholder}
                autoFocus
              />
            )}
          </div>

          {/* Start + End date */}
          <div className="flex gap-2">
            <div className="flex-1">
              <label htmlFor="subscriptionform-startDateLabel" className={labelCls}>{t.subscriptionForm.startDateLabel}</label>
              <input id="subscriptionform-startDateLabel" className={inputCls} type="date" value={startDate} onChange={e => setStartDate(e.target.value)} />
            </div>
            <div className="flex-1">
              <label htmlFor="subscriptionform-endDateLabel" className={labelCls}>{t.subscriptionForm.endDateLabel}</label>
              <input id="subscriptionform-endDateLabel"
                className={`${inputCls} ${isOneTime ? "opacity-60 cursor-not-allowed" : ""}`}
                type="date"
                value={isOneTime ? startDate : endDate}
                onChange={e => setEndDate(e.target.value)}
                disabled={isOneTime}
              />
            </div>
          </div>

          {/* Color override */}
          <div>
            <label htmlFor="subscriptionform-colorLabel" className={labelCls}>{t.subscriptionForm.colorLabel}</label>
            <div className="flex gap-2 items-center">
              <input id="subscriptionform-colorLabel"
                className={`${inputCls} flex-1`}
                value={color}
                onChange={e => setColor(e.target.value.replace(/[^0-9a-fA-F]/g, "").slice(0, 6))}
                placeholder={t.subscriptionForm.colorPlaceholder}
                maxLength={6}
              />
              {color && (
                <div className="w-8 h-8 rounded-full border border-gray-300 dark:border-gray-600 flex-shrink-0" style={{ backgroundColor: `#${color}` }} />
              )}
            </div>
          </div>

          {error && <p className="text-red-600 dark:text-red-400 text-xs">{error}</p>}

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={onCancel}
              className="flex-1 py-2 rounded-md text-sm border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
            >
              {t.subscriptionForm.cancelButton}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 py-2 rounded-md text-sm bg-blue-600 hover:bg-blue-500 text-white font-medium transition-colors disabled:opacity-50"
            >
              {saving ? t.subscriptionForm.savingLabel : isEdit ? t.subscriptionForm.saveButton : t.subscriptionForm.addButton}
            </button>
          </div>
        </form>
      </div>
    </ModalBackdrop>
  );
};

export default SubscriptionForm;
