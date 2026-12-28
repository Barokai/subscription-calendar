"use client";

import { formatIsoDate } from "@/lib/dates";
import { getErrorText } from "@/lib/error-text";
import React, { useMemo, useState } from "react";
import type { CardPurchase, CardPurchaseInput } from "@/lib/card-purchases";
import type { Subscription } from "@/lib/subscriptions";
import {
  classifyStatementRows,
  decodeStatement,
  flipSigns,
  guessStatementColumns,
  isPreselected,
  parseStatementRows,
  readStatementTable,
  toPurchaseInputs,
  type StatementColumns,
  type StatementRowStatus,
  type StatementTable,
} from "@/lib/card-statement";
import { readBankRow } from "@/lib/bank-statement";
import { useI18n } from "@/lib/i18n";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import ModalBackdrop from "./modal-backdrop";

/** A card, or the bank account (no id) */
export interface StatementSource {
  id: string | null;
  name: string;
}

interface CardStatementImportProps {
  card: StatementSource;
  existingPurchases: CardPurchase[];
  subscriptions: Subscription[];
  isDarkMode: boolean;
  userLocale: string;
  onImport: (purchases: CardPurchaseInput[]) => Promise<void>;
  onClose: () => void;
}

/** In the order shown; the last two are in the calendar already */
const STATUS_KINDS = ["new", "refund", "transfer", "debit", "credit", "recurring", "duplicate"] as const;
const isKnown = ({ kind }: StatementRowStatus) => kind === "recurring" || kind === "duplicate";

const COLUMN_KEYS = ["date", "description", "amount"] as const;

const CardStatementImport: React.FC<CardStatementImportProps> = ({
  card,
  existingPurchases,
  subscriptions,
  isDarkMode,
  userLocale,
  onImport,
  onClose,
}) => {
  const { t, tpl } = useI18n();
  const [table, setTable] = useState<StatementTable | null>(null);
  const [columns, setColumns] = useState<StatementColumns>({ date: -1, description: -1, amount: -1 });
  const [flipped, setFlipped] = useState(false);
  /** Rows the user switched on or off, by row index; the others follow their status */
  const [choices, setChoices] = useState<Record<number, boolean>>({});
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEscapeKey(onClose, !saving);

  const rows = useMemo(() => {
    if (!table) { return []; }
    const parsed = parseStatementRows(table, columns);
    const signed = flipped ? flipSigns(parsed) : parsed;
    return card.id === null ? signed.map(readBankRow) : signed;
  }, [table, columns, flipped, card.id]);
  const statuses = useMemo(
    () => classifyStatementRows(rows, card.id, existingPurchases, subscriptions),
    [rows, card.id, existingPurchases, subscriptions]
  );
  const isSelected = (index: number) => choices[index] ?? isPreselected(statuses[index]);
  const isShown = (index: number) => rows[index].description.toLowerCase().includes(search.trim().toLowerCase());
  const choose = (indexes: number[], selected: boolean) =>
    setChoices({ ...choices, ...Object.fromEntries(indexes.map((i) => [i, selected])) });
  const indexes = rows.map((_, i) => i);
  const groups = STATUS_KINDS.map((kind) => ({ kind, indexes: indexes.filter((i) => statuses[i].kind === kind) }))
    .filter((group) => group.indexes.length > 0);
  const selectedRows = rows.filter((_, i) => isSelected(i));
  const skipped = table ? table.rows.length - rows.length : 0;

  const handleFile = async (file: File) => {
    setError(null);
    const read = readStatementTable(decodeStatement(await file.arrayBuffer()));
    if (!read) {
      setError(t.cardStatement.errorUnreadable);
      return;
    }
    setTable(read);
    setColumns(guessStatementColumns(read));
    setFlipped(false);
    setSearch("");
    setChoices({});
  };

  const handleImport = async () => {
    setSaving(true);
    setError(null);
    try {
      await onImport(toPurchaseInputs(selectedRows, card.id));
      onClose();
    } catch (err) {
      setError(getErrorText(err, t, t.cardStatement.errorImportFailed));
      setSaving(false);
    }
  };

  const formatAmount = (amount: number) => amount.toLocaleString(userLocale, { style: "currency", currency: "EUR" });
  const formatDate = (iso: string) =>
    formatIsoDate(iso, userLocale, { day: "2-digit", month: "2-digit", year: "numeric" });
  const statusLabel = (status: StatementRowStatus): string | null => {
    switch (status.kind) {
      case "new": return null;
      case "refund": return t.cardStatement.statusRefund;
      case "transfer": return t.cardStatement.statusTransfer;
      case "debit": return t.cardStatement.statusDebit;
      case "credit": return t.cardStatement.statusCredit;
      case "duplicate": return t.cardStatement.statusDuplicate;
      case "recurring": return tpl(t.cardStatement.statusRecurring, { name: status.subscription.name });
    }
  };

  const border = isDarkMode ? "border-gray-700" : "border-gray-200";
  const inputCls = `w-full px-2 py-1.5 rounded-md border text-sm ${
    isDarkMode ? "bg-gray-800 border-gray-600 text-white" : "bg-gray-50 border-gray-300 text-gray-900"
  }`;
  const columnLabels = {
    date: t.cardStatement.dateColumn,
    description: t.cardStatement.descriptionColumn,
    amount: t.cardStatement.amountColumn,
  };

  return (
    <ModalBackdrop panelClassName="max-w-2xl">
      <div
        className={`flex flex-col max-h-[90vh] ${isDarkMode ? "bg-gray-900 text-white" : "bg-white text-gray-800"}`}
        data-component="card-statement-import"
      >
        <h2 className={`p-5 text-lg font-bold border-b ${border}`}>{tpl(t.cardStatement.title, { name: card.name })}</h2>

        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          <p className="text-sm text-gray-600 dark:text-gray-400">{card.id === null ? t.bankPurchases.instructions : t.cardStatement.instructions}</p>
          <input
            type="file"
            accept=".csv,.txt"
            aria-label={t.cardStatement.fileLabel}
            className={inputCls}
            disabled={saving}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) { void handleFile(file); }
            }}
          />

          {table && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {COLUMN_KEYS.map((key) => (
                  <label key={key} className="text-sm">
                    {columnLabels[key]}
                    <select
                      className={`mt-1 ${inputCls}`}
                      value={columns[key]}
                      onChange={(e) => {
                        setColumns({ ...columns, [key]: Number(e.target.value) });
                        setChoices({});
                      }}
                    >
                      <option value={-1}>–</option>
                      {table.columns.map((name, col) => (
                        <option key={col} value={col}>{name}</option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={flipped}
                  onChange={(e) => { setFlipped(e.target.checked); setChoices({}); }}
                />
                {t.cardStatement.flipSigns}
              </label>

              {rows.length === 0 ? (
                <p className="text-sm text-amber-700 dark:text-amber-400">{t.cardStatement.noRows}</p>
              ) : (
                <>
                <fieldset className={`rounded-lg border p-3 text-sm space-y-1.5 ${border}`}>
                  <legend className="px-1 font-medium">{t.cardStatement.groupsTitle}</legend>
                  {groups.map((group) => {
                    const selected = group.indexes.filter(isSelected).length;
                    return (
                      <label key={group.kind} className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selected === group.indexes.length}
                          ref={(input) => {
                            if (input) { input.indeterminate = selected > 0 && selected < group.indexes.length; }
                          }}
                          onChange={(e) => choose(group.indexes, e.target.checked)}
                        />
                        <span className="flex-1">{t.cardStatement.groups[group.kind]} ({group.indexes.length})</span>
                        <span className="tabular-nums">
                          {formatAmount(group.indexes.reduce((sum, i) => sum + rows[i].amount, 0))}
                        </span>
                      </label>
                    );
                  })}
                </fieldset>
                <div className="flex gap-3">
                  <input
                    type="search"
                    className={inputCls}
                    placeholder={t.cardStatement.searchPlaceholder}
                    aria-label={t.cardStatement.searchPlaceholder}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => choose(indexes.filter((i) => isShown(i) && !isKnown(statuses[i])), true)}
                    className="flex-shrink-0 px-3 rounded-md text-sm border border-gray-300 dark:border-gray-600"
                  >
                    {t.cardStatement.selectShown}
                  </button>
                </div>
                <ul className={`rounded-lg border divide-y ${border} ${isDarkMode ? "divide-gray-700" : "divide-gray-200"}`}>
                  {rows.map((row, i) => {
                    if (!isShown(i)) { return null; }
                    const label = statusLabel(statuses[i]);
                    return (
                      <li key={i}>
                        <label className={`flex items-center gap-3 px-3 py-2 text-sm cursor-pointer ${isSelected(i) ? "" : "opacity-60"}`}>
                          <input
                            type="checkbox"
                            checked={isSelected(i)}
                            onChange={(e) => setChoices({ ...choices, [i]: e.target.checked })}
                          />
                          <span className="flex-shrink-0 tabular-nums">{formatDate(row.date)}</span>
                          <span className="flex-1 min-w-0">
                            <span className="block truncate">{row.description}</span>
                            {label && <span className="block text-xs text-amber-700 dark:text-amber-400">{label}</span>}
                          </span>
                          <span className="flex-shrink-0 tabular-nums">{formatAmount(row.amount)}</span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
                </>
              )}
              {skipped > 0 && (
                <p className="text-xs text-amber-700 dark:text-amber-400">{tpl(t.cardStatement.skippedRows, { count: skipped })}</p>
              )}
            </>
          )}
        </div>

        <div className={`p-5 border-t space-y-3 ${border}`}>
          {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
          {rows.length > 0 && (
            <p className="text-sm font-medium">
              {tpl(t.cardStatement.selection, {
                selected: selectedRows.length,
                total: rows.length,
                amount: formatAmount(selectedRows.reduce((sum, row) => sum + row.amount, 0)),
              })}
            </p>
          )}
          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="flex-1 py-2 rounded-md text-sm border border-gray-300 dark:border-gray-600 disabled:opacity-50"
            >
              {t.cardStatement.cancelButton}
            </button>
            <button
              type="button"
              onClick={handleImport}
              disabled={saving || selectedRows.length === 0}
              className="flex-1 py-2 rounded-md text-sm bg-blue-600 hover:bg-blue-500 text-white font-medium disabled:opacity-50"
            >
              {saving ? t.cardStatement.importingLabel : t.cardStatement.importButton}
            </button>
          </div>
        </div>
      </div>
    </ModalBackdrop>
  );
};

export default CardStatementImport;
