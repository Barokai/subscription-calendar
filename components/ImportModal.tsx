"use client";

import { getErrorText } from "@/lib/error-text";
import React, { useState, useCallback } from "react";
import {
  parseCsv,
  detectFormat,
  detectColumns,
  parseBankStatement,
  detectRecurring,
  parsePivotCsv,
  hasMonthWithoutYear,
  type RecurringCandidate,
  type PivotRow,
  type ColumnMapping,
} from "@/lib/csv-import";
import { Subscription, SubscriptionInput } from "@/lib/subscriptions";
import { getPriceVersions, pivotToIncomeInputs, pivotToSubscriptionInputs } from "@/lib/import-inputs";
import { findMatchingSubscriptions } from "@/lib/subscription-versioning";
import { Income, IncomeInput } from "@/lib/incomes";
import { CreditCard } from "@/lib/credit-cards";
import { renderSubscriptionIcon } from "./icon-utils";
import { INCOME_CATEGORY } from "@/lib/entry-symbols";
import { useI18n } from "@/lib/i18n";
import ModalBackdrop from "./modal-backdrop";
import { useEscapeKey } from "@/hooks/useEscapeKey";

type Step = "upload" | "preview";
type PivotType = "expenses" | "income";

interface ImportModalProps {
  isDarkMode: boolean;
  existingSubscriptions: Subscription[];
  existingIncomes: Income[];
  creditCards: CreditCard[];
  onImport: (subscriptions: SubscriptionInput[]) => Promise<void>;
  onImportIncomes?: (incomes: IncomeInput[]) => Promise<void>;
  onCancel: () => void;
}

function toInput(c: RecurringCandidate): SubscriptionInput {
  return {
    name: c.name,
    amount: c.averageAmount,
    currency: "EUR",
    frequency: c.frequency,
    dayOfMonth: c.dayOfMonth,
    startDate: c.firstSeen,
    endDate: null,
    category: null,
    color: null,
  };
}

const isValidYear = (value: string) => /^20\d{2}$/.test(value);
const isValidDay = (value: string) => /^\d{1,2}$/.test(value) && Number(value) >= 1 && Number(value) <= 31;

/** Keep a few price changes apart by default; a bill that differs every month is better averaged. */
const MAX_DEFAULT_PRICES = 3;

/** Choices made for a single pivot row, by row index; they win over the file and the general settings. */
interface RowChoice {
  day?: string;
  /** BANK or a card id */
  payment?: string;
  keepPriceChanges?: boolean;
}

const BANK = "bank";

const ImportModal: React.FC<ImportModalProps> = ({
  isDarkMode,
  existingSubscriptions,
  existingIncomes,
  creditCards,
  onImport,
  onImportIncomes,
  onCancel,
}) => {
  const { t, tpl } = useI18n();
  const [step, setStep] = useState<Step>("upload");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const [format, setFormat] = useState<"bank" | "pivot" | null>(null);
  const [bankCandidates, setBankCandidates] = useState<RecurringCandidate[]>([]);
  const [pivotRows, setPivotRows] = useState<PivotRow[]>([]);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  /** Rows of a pivot file whose month columns have no year */
  const [rowsWithoutYear, setRowsWithoutYear] = useState<string[][] | null>(null);
  const [year, setYear] = useState(() => String(new Date().getFullYear()));
  const [rowChoices, setRowChoices] = useState<Record<number, RowChoice>>({});

  const [pivotType, setPivotType] = useState<PivotType>("expenses");
  const [defaultDayOfMonth, setDefaultDayOfMonth] = useState("1");
  const [importPaymentMethod, setImportPaymentMethod] = useState<"bank" | "credit_card">("bank");
  const [importCreditCardId, setImportCreditCardId] = useState("");

  const bg = isDarkMode ? "bg-gray-900 text-white" : "bg-white text-gray-800";
  const inputCls = `w-full px-3 py-2 rounded-md border text-sm ${isDarkMode ? "bg-gray-800 border-gray-600 text-white" : "bg-gray-50 border-gray-300 text-gray-900"}`;
  const rowInputCls = `px-2 py-1 rounded border text-xs ${isDarkMode ? "bg-gray-800 border-gray-600 text-white" : "bg-white border-gray-300 text-gray-900"}`;
  const rowCls = (active: boolean) =>
    `flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
      active
        ? "border-blue-500 bg-blue-500/20"
        : isDarkMode
        ? "border-gray-700 hover:border-gray-500"
        : "border-gray-200 hover:border-gray-400"
    }`;

  const isDuplicate = useCallback((row: PivotRow) => {
    if (pivotType === "income") {
      const n = row.name.toLowerCase().trim();
      return existingIncomes.some((i) => i.name.toLowerCase().trim() === n);
    }
    return findMatchingSubscriptions(existingSubscriptions, row).length > 0;
  }, [pivotType, existingSubscriptions, existingIncomes]);

  useEscapeKey(onCancel, true);

  const processFile = useCallback((text: string) => {
    setError(null);
    const rows = parseCsv(text);
    const fmt = detectFormat(rows);

    if (fmt === "unknown") {
      setError(t.importModal.unknownFormatError);
      return;
    }

    if (fmt === "pivot") {
      const parsed = parsePivotCsv(rows, isValidYear(year) ? Number(year) : undefined);
      if (parsed.length === 0) {
        setError(t.importModal.noRowsError);
        return;
      }
      setPivotRows(parsed);
      setRowsWithoutYear(hasMonthWithoutYear(rows[0]) ? rows : null);
      setRowChoices({});
      // Pre-deselect rows matching existing subscriptions (default type is "expenses")
      setSelected(
        new Set(
          parsed
            .map((row, i) => ({ row, i }))
            .filter(({ row }) => findMatchingSubscriptions(existingSubscriptions, row).length === 0)
            .map(({ i }) => i)
        )
      );
      setFormat("pivot");
    } else {
      const headers = rows[0];
      const mapping: ColumnMapping | null = detectColumns(
        headers.map((h) => h.toLowerCase())
      );
      if (!mapping) {
        setError(t.importModal.detectColumnError);
        return;
      }
      const transactions = parseBankStatement(rows.slice(1), mapping);
      const candidates = detectRecurring(transactions);
      if (candidates.length === 0) {
        setError(t.importModal.noRecurringError);
        return;
      }
      setBankCandidates(candidates);
      setSelected(new Set(candidates.map((_, i) => i)));
      setFormat("bank");
    }

    setStep("preview");
  }, [existingSubscriptions, t, year]);

  const changeYear = (value: string) => {
    setYear(value);
    if (rowsWithoutYear && isValidYear(value)) {
      setPivotRows(parsePivotCsv(rowsWithoutYear, Number(value)));
    }
  };

  const chooseForRow = (index: number, choice: RowChoice) =>
    setRowChoices((prev) => ({ ...prev, [index]: { ...prev[index], ...choice } }));

  /** Card named in the file; undefined if the text matches neither a card nor a bank payment. */
  const findPayment = (text: string): string | undefined => {
    const name = text.toLowerCase();
    return creditCards.find((card) => card.name.trim().toLowerCase() === name)?.id
      ?? (/^(bank|konto|lastschrift|überweisung|sepa)/.test(name) ? BANK : undefined);
  };

  const getRowSettings = (row: PivotRow, index: number) => {
    const choice = rowChoices[index] ?? {};
    const defaultPayment = importPaymentMethod === "credit_card" ? importCreditCardId : BANK;
    const allPrices = getPriceVersions(row);
    const averages = getPriceVersions(row, false);
    // Skipped months also make several entries, but these are not price changes.
    const prices = allPrices.length - averages.length + 1;
    const keepPriceChanges = choice.keepPriceChanges ?? prices <= MAX_DEFAULT_PRICES;
    const versions = keepPriceChanges ? allPrices : averages;
    const ended = versions.every(({ endDate }) => endDate !== null);
    return {
      day: choice.day ?? (row.dayOfMonth !== null ? String(row.dayOfMonth) : defaultDayOfMonth),
      payment: choice.payment ?? findPayment(row.paymentMethodText) ?? defaultPayment,
      unknownPayment:
        choice.payment === undefined && row.paymentMethodText !== "" && !findPayment(row.paymentMethodText),
      prices,
      keepPriceChanges,
      amount: versions[versions.length - 1].amount,
      frequency: versions[0].frequency,
      endDate: ended ? versions.map(({ endDate }) => endDate!).sort().at(-1)! : null,
    };
  };

  const handleFile = (file: File) => {
    if (!file.name.endsWith(".csv") && !file.name.endsWith(".txt")) {
      setError(t.importModal.invalidFileError);
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => processFile(e.target?.result as string);
    reader.readAsText(file, "utf-8");
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) { handleFile(file); }
  };

  const total = format === "pivot" ? pivotRows.length : bankCandidates.length;

  const toggleAll = () => {
    if (selected.size === total) {
      setSelected(new Set());
    } else {
      setSelected(new Set(Array.from({ length: total }, (_, i) => i)));
    }
  };

  const toggle = (i: number) => {
    const next = new Set(selected);
    if (next.has(i)) { next.delete(i); } else { next.add(i); }
    setSelected(next);
  };

  const handleConfirm = async () => {
    setSaving(true);
    setError(null);
    try {
      const pivotSelection = pivotRows
        .map((row, i) => ({ row, settings: getRowSettings(row, i) }))
        .filter((_, i) => selected.has(i));
      const fail = (message: string) => {
        setError(message);
        setSaving(false);
      };

      if (format === "pivot") {
        if (rowsWithoutYear && !isValidYear(year)) { return fail(t.importModal.errorInvalidYear); }
        const invalidDay = pivotSelection.find(({ settings }) => !isValidDay(settings.day));
        if (invalidDay) { return fail(tpl(t.importModal.errorInvalidDay, { name: invalidDay.row.name })); }
      }

      if (format === "pivot" && pivotType === "income") {
        const inputs = pivotSelection.flatMap(({ row, settings }) =>
          pivotToIncomeInputs(row, {
            dayOfMonth: Number(settings.day),
            keepPriceChanges: settings.keepPriceChanges,
          })
        );
        if (onImportIncomes) { await onImportIncomes(inputs); }
      } else if (format === "pivot") {
        if (pivotSelection.some(({ settings }) => !settings.payment)) {
          return fail(t.importModal.errorCreditCardRequired);
        }
        await onImport(
          pivotSelection.flatMap(({ row, settings }) =>
            pivotToSubscriptionInputs(row, {
              dayOfMonth: Number(settings.day),
              keepPriceChanges: settings.keepPriceChanges,
              creditCardId: settings.payment === BANK ? null : settings.payment,
            })
          )
        );
      } else {
        if (importPaymentMethod === "credit_card" && !importCreditCardId) {
          return fail(t.importModal.errorCreditCardRequired);
        }
        await onImport(
          bankCandidates
            .filter((_, i) => selected.has(i))
            .map((candidate) => ({
              ...toInput(candidate),
              paymentMethod: importPaymentMethod,
              creditCardId: importPaymentMethod === "credit_card" ? importCreditCardId : null,
            }))
        );
      }
    } catch (err) {
      setError(getErrorText(err, t.importModal.importFailedError));
      setSaving(false);
    }
  };

  const FREQ_LABEL: Record<string, string> = {
    monthly: t.importModal.frequencyMonthly,
    yearly: t.importModal.frequencyYearly,
    quarterly: t.importModal.frequencyQuarterly,
    biannually: t.importModal.frequencyBiannually,
    weekly: t.importModal.frequencyWeekly,
  };

  const confirmLabel = () => {
    if (saving) {return t.importModal.importingLabel;}
    if (format === "pivot" && pivotType === "income") {
      return selected.size !== 1
        ? tpl(t.importModal.importIncomeButtonPlural, { count: selected.size })
        : tpl(t.importModal.importIncomeButton, { count: selected.size });
    }
    return selected.size !== 1
      ? tpl(t.importModal.importButtonPlural, { count: selected.size })
      : tpl(t.importModal.importButton, { count: selected.size });
  };

  return (
    <ModalBackdrop panelClassName="max-w-lg">
      <div className={`w-full flex flex-col max-h-[90vh] ${bg}`} data-component="import-modal">
        {/* Header */}
        <div className="flex items-center p-5 border-b border-gray-200 dark:border-gray-700 flex-shrink-0">
          <h2 className="text-lg font-bold flex-1">
            {step === "upload" && t.importModal.uploadTitle}
            {step === "preview" && (
              <>
                {format === "pivot" ? t.importModal.previewPivotTitle : t.importModal.previewTitle}{" "}
                <span className="text-sm font-normal text-gray-600 dark:text-gray-400">
                  ({tpl(t.importModal.previewFoundCount, { count: total })})
                </span>
              </>
            )}
          </h2>
          <button onClick={onCancel} className="text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200">✕</button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto flex-1 p-5">
          {/* ── Step 1: Upload ── */}
          {step === "upload" && (
            <div className="space-y-4">
              <p className="text-sm text-gray-600 dark:text-gray-400">
                {t.importModal.uploadInstructions}
              </p>

              <label
                className={`relative focus-within:ring-2 focus-within:ring-blue-500 flex flex-col items-center justify-center gap-3 border-2 border-dashed rounded-xl p-8 cursor-pointer transition-colors ${
                  isDragging
                    ? "border-blue-500 bg-blue-500/10"
                    : isDarkMode
                    ? "border-gray-600 hover:border-gray-400"
                    : "border-gray-300 hover:border-gray-500"
                }`}
                onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
              >
                <span className="text-3xl">📄</span>
                <span className="text-sm text-gray-600 dark:text-gray-400">{t.importModal.dragDropText}</span>
                <span className="text-xs text-gray-600 dark:text-gray-400">{t.importModal.fileFormats}</span>
                <input
                  type="file"
                  accept=".csv,.txt"
                  className="sr-only"
                  onChange={(e) => { if (e.target.files?.[0]) { handleFile(e.target.files[0]); } }}
                />
              </label>

              <details className="text-xs text-gray-600 dark:text-gray-400 space-y-1">
                <summary className="cursor-pointer hover:text-gray-400">{t.importModal.supportedFormatsTitle}</summary>
                <div className="mt-2 space-y-2 pl-2">
                  <p><strong>{t.importModal.bankStatementLabel}</strong> {t.importModal.bankStatementDesc}</p>
                  <p><strong>{t.importModal.pivotSheetLabel}</strong> {t.importModal.pivotSheetDesc}</p>
                </div>
              </details>

              {error && <p className="text-red-600 dark:text-red-400 text-sm">{error}</p>}
            </div>
          )}

          {/* ── Step 2: Preview / select ── */}
          {step === "preview" && (
            <div className="space-y-3">
              {/* Pivot-specific options: type selector + billing day */}
              {format === "pivot" && (
                <div className={`flex gap-3 p-3 rounded-lg ${isDarkMode ? "bg-gray-800" : "bg-gray-100"}`}>
                  <div className="flex-1">
                    <label htmlFor="importmodal-pivotTypeLabel" className="block text-xs text-gray-600 dark:text-gray-400 mb-1">{t.importModal.pivotTypeLabel}</label>
                    <select id="importmodal-pivotTypeLabel"
                      className={inputCls}
                      value={pivotType}
                      onChange={(e) => setPivotType(e.target.value as PivotType)}
                    >
                      <option value="expenses">{t.importModal.pivotTypeExpenses}</option>
                      <option value="income">{t.importModal.pivotTypeIncome}</option>
                    </select>
                  </div>
                  {rowsWithoutYear && (
                    <div className="w-24">
                      <label className="block text-xs text-gray-600 dark:text-gray-400 mb-1" htmlFor="import-year">{t.importModal.yearLabel}</label>
                      <input
                        id="import-year"
                        type="number"
                        min="2000"
                        max="2100"
                        className={`${inputCls} ${isValidYear(year) ? "" : "border-red-500"}`}
                        value={year}
                        onChange={(e) => changeYear(e.target.value)}
                      />
                    </div>
                  )}
                  <div className="w-32">
                    <label htmlFor="importmodal-defaultDayLabel" className="block text-xs text-gray-600 dark:text-gray-400 mb-1">{t.importModal.defaultDayLabel}</label>
                    <input id="importmodal-defaultDayLabel"
                      type="number"
                      min="1"
                      max="31"
                      className={inputCls}
                      value={defaultDayOfMonth}
                      onChange={(e) => setDefaultDayOfMonth(e.target.value)}
                    />
                  </div>
                </div>
              )}

              {(format === "bank" || (format === "pivot" && pivotType === "expenses")) && (
                <div className={`grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-lg ${isDarkMode ? "bg-gray-800" : "bg-gray-100"}`}>
                  <div>
                    <label htmlFor="importmodal-importPaymentMethodLabel" className="block text-xs text-gray-600 dark:text-gray-400 mb-1">{t.importModal.importPaymentMethodLabel}</label>
                    <select id="importmodal-importPaymentMethodLabel"
                      className={inputCls}
                      value={importPaymentMethod}
                      onChange={(e) => {
                        const nextMethod = e.target.value as "bank" | "credit_card";
                        setImportPaymentMethod(nextMethod);
                        if (nextMethod === "bank") {
                          setImportCreditCardId("");
                        }
                      }}
                    >
                      <option value="bank">{t.importModal.importPaymentMethodBank}</option>
                      <option value="credit_card">{t.importModal.importPaymentMethodCreditCard}</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="importmodal-importCreditCardLabel" className="block text-xs text-gray-600 dark:text-gray-400 mb-1">{t.importModal.importCreditCardLabel}</label>
                    <select id="importmodal-importCreditCardLabel"
                      className={`${inputCls} ${importPaymentMethod !== "credit_card" ? "opacity-60 cursor-not-allowed" : ""}`}
                      value={importPaymentMethod === "credit_card" ? importCreditCardId : ""}
                      onChange={(e) => setImportCreditCardId(e.target.value)}
                      disabled={importPaymentMethod !== "credit_card"}
                    >
                      <option value="">{t.importModal.importCreditCardPlaceholder}</option>
                      {creditCards.map((card) => (
                        <option key={card.id} value={card.id}>
                          {card.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  {importPaymentMethod === "credit_card" && creditCards.length === 0 && (
                    <p className="text-xs text-amber-700 dark:text-amber-400 sm:col-span-2">{t.importModal.noCreditCardsHint}</p>
                  )}
                </div>
              )}

              <div className="flex items-center justify-between mb-1">
                <span className="text-xs text-gray-600 dark:text-gray-400">
                  {tpl(t.importModal.selectedCount, { selected: selected.size, total })}
                </span>
                <button onClick={toggleAll} className="text-xs text-blue-700 dark:text-blue-300 hover:text-blue-300 underline">
                  {selected.size === total ? t.importModal.deselectAll : t.importModal.selectAll}
                </button>
              </div>

              {format === "pivot" &&
                pivotRows.map((row, i) => {
                  const dup = isDuplicate(row);
                  const settings = getRowSettings(row, i);
                  // Without an interval every month becomes its own one-time income with its exact amount.
                  const hasPriceChoice =
                    settings.prices > 1 && (pivotType === "expenses" || row.hasExplicitFrequency);
                  return (
                    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- the checkbox is for the keyboard; its click arrives here
                    <div key={i} className={`${rowCls(selected.has(i))} flex-wrap`} onClick={() => toggle(i)}>
                      <input type="checkbox" aria-label={row.name} readOnly checked={selected.has(i)} className="flex-shrink-0" />
                      <div className="w-8 h-8 flex-shrink-0">
                        {renderSubscriptionIcon(row.name, null, "w-full h-full", pivotType === "income" ? INCOME_CATEGORY : row.category)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-medium truncate">{row.name}</div>
                        <div className="text-xs text-gray-600 dark:text-gray-400 flex flex-wrap gap-x-2 gap-y-0.5">
                          {row.category && <span>{row.category}</span>}
                          <span>{FREQ_LABEL[settings.frequency] ?? settings.frequency}</span>
                          {settings.endDate && (
                            <span className="text-amber-700 dark:text-amber-400">{tpl(t.importModal.endedLabel, { endDate: settings.endDate })}</span>
                          )}
                          {row.hasPriceVariance && (
                            <span
                              className="text-amber-700 dark:text-amber-400"
                              title={tpl(t.importModal.priceVarianceWarning, { min: row.minAmount.toFixed(2), max: row.maxAmount.toFixed(2) })}
                            >
                              {t.importModal.priceVariesLabel}
                            </span>
                          )}
                          {dup && (
                            <span className="text-orange-400">⚠ {t.importModal.duplicateWarning}</span>
                          )}
                        </div>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <div className="font-semibold">
                          {(hasPriceChoice ? settings.amount : row.averageAmount).toLocaleString("en", { style: "currency", currency: row.currency })}
                        </div>
                        <div className="text-xs text-gray-600 dark:text-gray-400">{tpl(t.importModal.sinceDateLabel, { date: row.startDate.slice(0, 7) })}</div>
                      </div>
                      {selected.has(i) && (
                        // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- not an action: only keeps clicks from reaching the row
                        <div
                          className="w-full flex flex-wrap items-center gap-2 pl-7 text-xs cursor-default"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <label className="flex items-center gap-1 text-gray-600 dark:text-gray-400">
                            {t.importModal.rowDayLabel}
                            <input
                              type="number"
                              min="1"
                              max="31"
                              className={`${rowInputCls} w-14 ${isValidDay(settings.day) ? "" : "border-red-500"}`}
                              value={settings.day}
                              onChange={(e) => chooseForRow(i, { day: e.target.value })}
                            />
                          </label>
                          {pivotType === "expenses" && (
                            <select
                              className={rowInputCls}
                              aria-label={t.importModal.rowPaymentLabel}
                              value={settings.payment}
                              onChange={(e) => chooseForRow(i, { payment: e.target.value })}
                            >
                              {!settings.payment && <option value="">{t.importModal.importCreditCardPlaceholder}</option>}
                              <option value={BANK}>{t.importModal.importPaymentMethodBank}</option>
                              {creditCards.map((card) => (
                                <option key={card.id} value={card.id}>{card.name}</option>
                              ))}
                            </select>
                          )}
                          {hasPriceChoice && (
                            <select
                              className={rowInputCls}
                              aria-label={t.importModal.rowPriceLabel}
                              value={settings.keepPriceChanges ? "keep" : "average"}
                              onChange={(e) => chooseForRow(i, { keepPriceChanges: e.target.value === "keep" })}
                            >
                              <option value="keep">{tpl(t.importModal.keepPricesOption, { count: settings.prices })}</option>
                              <option value="average">{t.importModal.averagePriceOption}</option>
                            </select>
                          )}
                          {pivotType === "expenses" && settings.unknownPayment && (
                            <span className="text-amber-700 dark:text-amber-400">
                              ⚠ {tpl(t.importModal.unknownCardHint, { name: row.paymentMethodText })}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}

              {format === "bank" &&
                bankCandidates.map((c, i) => (
                  // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- the checkbox is for the keyboard; its click arrives here
                  <div key={i} className={rowCls(selected.has(i))} onClick={() => toggle(i)}>
                    <input type="checkbox" aria-label={c.name} readOnly checked={selected.has(i)} className="flex-shrink-0" />
                    <div className="w-8 h-8 flex-shrink-0">
                      {renderSubscriptionIcon(c.name, null, "w-full h-full")}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium truncate text-sm">{c.name}</div>
                      <div className="text-xs text-gray-600 dark:text-gray-400">
                        {FREQ_LABEL[c.frequency]} · {tpl(t.importModal.timesSeenLabel, { count: c.occurrences.length })}
                        {c.frequency !== "weekly" && <> · {tpl(t.importModal.dayOfMonthLabel, { day: c.dayOfMonth })}</>}
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <div className="font-semibold">
                        {c.averageAmount.toLocaleString("en", { style: "currency", currency: "EUR" })}
                      </div>
                      <div className="text-xs text-gray-600 dark:text-gray-400">
                        since {c.firstSeen.slice(0, 7)}
                      </div>
                    </div>
                  </div>
                ))}

              {error && <p className="text-red-600 dark:text-red-400 text-sm mt-2">{error}</p>}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-5 border-t border-gray-200 dark:border-gray-700 flex-shrink-0 flex gap-2">
          {step === "upload" && (
            <button onClick={onCancel} className={`flex-1 py-2 rounded-md text-sm border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors`}>
              {t.importModal.cancelButton}
            </button>
          )}

          {step === "preview" && (
            <>
              <button
                onClick={() => { setStep("upload"); setError(null); }}
                className="flex-1 py-2 rounded-md text-sm border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
              >
                {t.importModal.backButton}
              </button>
              <button
                onClick={handleConfirm}
                disabled={selected.size === 0 || saving}
                className="flex-1 py-2 rounded-md text-sm bg-blue-600 hover:bg-blue-500 text-white font-medium transition-colors disabled:opacity-50"
              >
                {confirmLabel()}
              </button>
            </>
          )}
        </div>
      </div>
    </ModalBackdrop>
  );
};

export default ImportModal;
