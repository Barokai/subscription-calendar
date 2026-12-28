"use client";

import { getErrorText } from "@/lib/error-text";
import React, { useMemo, useState } from "react";
import { CreditCard, CreditCardInput } from "@/lib/credit-cards";
import type { StatementSource } from "./CardStatementImport";
import { CardPurchase } from "@/lib/card-purchases";
import { getCardColor } from "@/lib/card-bills";
import { Subscription } from "@/lib/subscriptions";
import { parseDayOfMonth } from "@/lib/frequency-utils";
import { useI18n } from "@/lib/i18n";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import ModalBackdrop from "./modal-backdrop";

interface CreditCardManagerProps {
  creditCards: CreditCard[];
  /** Including shared ones, so that the colors match the calendar */
  allCreditCards: CreditCard[];
  /** Still loading or failed to load */
  cardsUnavailable: boolean;
  subscriptions: Subscription[];
  isDarkMode: boolean;
  onAdd: (input: CreditCardInput) => Promise<void>;
  onUpdate: (id: string, input: Partial<CreditCardInput>) => Promise<void>;
  onRemove: (id: string) => Promise<void>;
  purchases: CardPurchase[];
  /** Without the stored purchases, an import could not recognize duplicates, and deleting a card would not mention them */
  purchasesUnavailable: boolean;
  purchasesError: string | null;
  onImportStatement: (source: StatementSource) => void;
  onRemovePurchases: (cardId: string | null) => Promise<void>;
}

// Days as typed: a field must be allowed to be empty for a moment
const EMPTY_FORM = { name: "", statementDay: "1", dueDay: "1" };

const CreditCardManager: React.FC<CreditCardManagerProps> = ({
  creditCards,
  allCreditCards,
  cardsUnavailable,
  subscriptions,
  isDarkMode,
  onAdd,
  onUpdate,
  onRemove,
  purchases,
  purchasesUnavailable,
  purchasesError,
  onImportStatement,
  onRemovePurchases,
}) => {
  const { t, tpl } = useI18n();
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const bg = isDarkMode ? "bg-gray-800 text-white" : "bg-white text-gray-800";
  const inputCls = `w-full px-3 py-2 rounded-md border text-sm ${
    isDarkMode
      ? "bg-gray-700 border-gray-600 text-white"
      : "bg-gray-50 border-gray-300 text-gray-900"
  }`;

  const linkedCountByCard = useMemo(() => {
    const counts = new Map<string, number>();
    for (const sub of subscriptions) {
      if (sub.paymentMethod !== "credit_card" || !sub.creditCardId) {
        continue;
      }
      counts.set(sub.creditCardId, (counts.get(sub.creditCardId) ?? 0) + 1);
    }
    return counts;
  }, [subscriptions]);

  useEscapeKey(closeForm, showForm);

  function openAdd() {
    setEditId(null);
    setForm(EMPTY_FORM);
    setError(null);
    setShowForm(true);
  }

  function openEdit(card: CreditCard) {
    setEditId(card.id);
    setForm({
      name: card.name,
      statementDay: String(card.statementDay),
      dueDay: String(card.dueDay),
    });
    setError(null);
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditId(null);
    setError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmedName = form.name.trim();
    if (!trimmedName) {
      setError(t.creditCards.errorNameRequired);
      return;
    }
    const statementDay = parseDayOfMonth(form.statementDay);
    const dueDay = parseDayOfMonth(form.dueDay);
    if (statementDay === null || dueDay === null) {
      setError(t.creditCards.errorInvalidDay);
      return;
    }

    try {
      setSaving(true);
      setError(null);
      const input: CreditCardInput = {
        name: trimmedName,
        statementDay,
        dueDay,
      };
      if (editId) {
        await onUpdate(editId, input);
      } else {
        await onAdd(input);
      }
      closeForm();
    } catch (err) {
      setError(getErrorText(err, t, t.creditCards.errorSaveFailed));
    } finally {
      setSaving(false);
    }
  }

  const bankAccount: StatementSource = { id: null, name: t.bankPurchases.account };
  const countPurchases = (card: StatementSource) => purchases.filter((p) => p.creditCardId === card.id).length;

  async function handleRemovePurchases(card: StatementSource) {
    if (!window.confirm(tpl(t.creditCards.removePurchasesConfirm, { name: card.name, count: countPurchases(card) }))) {
      return;
    }
    try {
      setError(null);
      await onRemovePurchases(card.id);
    } catch (err) {
      setError(getErrorText(err, t, t.creditCards.errorRemovePurchasesFailed));
    }
  }

  async function handleDelete(card: CreditCard) {
    const linkedCount = linkedCountByCard.get(card.id) ?? 0;
    const purchaseCount = countPurchases(card);
    const question = tpl(t.creditCards.deleteConfirm, { name: card.name, count: linkedCount });
    const confirmed = window.confirm(
      purchaseCount > 0
        ? `${question}\n\n${tpl(t.creditCards.deleteWithPurchases, { count: purchaseCount })}`
        : question
    );
    if (!confirmed) {
      return;
    }

    try {
      setError(null);
      await onRemove(card.id);
    } catch (err) {
      setError(getErrorText(err, t, t.creditCards.errorDeleteFailed));
    }
  }

  return (
    <div className={`rounded-xl border ${isDarkMode ? "border-gray-700" : "border-gray-200"} ${bg}`}>
      <div className={`flex items-center justify-between px-4 py-3 border-b ${isDarkMode ? "border-gray-700 bg-gray-800" : "border-gray-200 bg-gray-50"} rounded-t-xl`}>
        <h2 className="text-base font-semibold">{t.creditCards.title}</h2>
        <button
          onClick={openAdd}
          className="px-3 py-1 rounded-md text-sm bg-indigo-600 hover:bg-indigo-500 text-white font-medium transition-colors"
        >
          + {t.creditCards.addButton}
        </button>
      </div>

      <div className="divide-y divide-gray-200 dark:divide-gray-700">
        {creditCards.length === 0 ? (
          !cardsUnavailable && <p className="px-4 py-4 text-sm text-gray-600 dark:text-gray-400">{t.creditCards.noCardsMessage}</p>
        ) : (
          creditCards.map((card) => {
            const linkedCount = linkedCountByCard.get(card.id) ?? 0;
            return (
              <div key={card.id} className="flex flex-wrap sm:flex-nowrap items-center justify-between px-4 py-3 gap-3">
                <div className="w-full sm:w-auto sm:flex-1 min-w-0">
                  <div className="font-medium text-sm truncate">
                    <span
                      className="inline-block w-3 h-3 rounded-full mr-2 align-middle"
                      style={{ backgroundColor: getCardColor(card, allCreditCards) }}
                    />
                    {card.name}
                  </div>
                  <div className="text-xs text-gray-600 dark:text-gray-400">
                    {tpl(t.creditCards.statementDayLabelShort, { day: card.statementDay })} ·{" "}
                    {tpl(t.creditCards.dueDayLabelShort, { day: card.dueDay })} ·{" "}
                    {tpl(t.creditCards.linkedExpensesLabel, { count: linkedCount })}
                  </div>
                  {countPurchases(card) > 0 && (
                    <div className="text-xs text-gray-600 dark:text-gray-400">
                      {tpl(t.creditCards.purchasesLabel, { count: countPurchases(card) })} ·{" "}
                      <button onClick={() => handleRemovePurchases(card)} className="underline text-red-600 dark:text-red-400">
                        {t.creditCards.removePurchasesButton}
                      </button>
                    </div>
                  )}
                </div>
                <div className="flex gap-2 flex-shrink-0">
                  <button
                    onClick={() => onImportStatement(card)}
                    disabled={purchasesUnavailable}
                    className="text-xs px-2 py-1 rounded border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors disabled:opacity-50"
                  >
                    📥 {t.creditCards.importStatementButton}
                  </button>
                  <button
                    onClick={() => openEdit(card)}
                    className="text-xs px-2 py-1 rounded border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                    aria-label={t.creditCards.editButton}
                  >
                    ✏
                  </button>
                  <button
                    onClick={() => handleDelete(card)}
                    disabled={purchasesUnavailable}
                    title={purchasesUnavailable ? t.creditCards.deleteUnavailable : undefined}
                    className="disabled:opacity-50 text-xs px-2 py-1 rounded border border-red-300 dark:border-red-700 hover:bg-red-50 dark:hover:bg-red-900 text-red-600 dark:text-red-400 transition-colors"
                    aria-label={t.creditCards.deleteButton}
                  >
                    ✕
                  </button>
                </div>
              </div>
            );
          })
        )}
        <div className="flex flex-wrap sm:flex-nowrap items-center justify-between px-4 py-3 gap-3">
          <div className="w-full sm:w-auto sm:flex-1 min-w-0">
            <div className="font-medium text-sm">🏦 {bankAccount.name}</div>
            <div className="text-xs text-gray-600 dark:text-gray-400">{t.bankPurchases.hint}</div>
            {countPurchases(bankAccount) > 0 && (
              <div className="text-xs text-gray-600 dark:text-gray-400">
                {tpl(t.creditCards.purchasesLabel, { count: countPurchases(bankAccount) })} ·{" "}
                <button onClick={() => handleRemovePurchases(bankAccount)} className="underline text-red-600 dark:text-red-400">
                  {t.creditCards.removePurchasesButton}
                </button>
              </div>
            )}
          </div>
          <button
            onClick={() => onImportStatement(bankAccount)}
            disabled={purchasesUnavailable}
            className="flex-shrink-0 text-xs px-2 py-1 rounded border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors disabled:opacity-50"
          >
            📥 {t.creditCards.importStatementButton}
          </button>
        </div>
      </div>

      {purchasesError && (
        <p className="px-4 py-3 text-sm text-red-600 dark:text-red-400">
          {t.creditCards.purchasesLoadFailed}
        </p>
      )}
      {error && !showForm && <p className="px-4 py-3 text-sm text-red-600 dark:text-red-400">{error}</p>}

      {showForm && (
        <ModalBackdrop onClose={closeForm} panelClassName="max-w-lg">
          <div className={`w-full p-6 ${bg}`} data-component="credit-card-manager-form">
            <h3 className="text-lg font-bold mb-4">
              {editId ? t.creditCards.editTitle : t.creditCards.addTitle}
            </h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="creditcardmanager-nameLabel" className="block text-sm font-medium mb-1">{t.creditCards.nameLabel}</label>
                <input id="creditcardmanager-nameLabel"
                  className={inputCls}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder={t.creditCards.namePlaceholder}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="creditcardmanager-statementDayLabel" className="block text-sm font-medium mb-1">{t.creditCards.statementDayLabel}</label>
                  <input id="creditcardmanager-statementDayLabel"
                    type="number"
                    min={1}
                    max={31}
                    className={inputCls}
                    value={form.statementDay}
                    onChange={(e) => setForm({ ...form, statementDay: e.target.value })}
                  />
                </div>
                <div>
                  <label htmlFor="creditcardmanager-dueDayLabel" className="block text-sm font-medium mb-1">{t.creditCards.dueDayLabel}</label>
                  <input id="creditcardmanager-dueDayLabel"
                    type="number"
                    min={1}
                    max={31}
                    className={inputCls}
                    value={form.dueDay}
                    onChange={(e) => setForm({ ...form, dueDay: e.target.value })}
                  />
                </div>
              </div>
              <p className="text-xs text-gray-600 dark:text-gray-400">{t.creditCards.daysHint}</p>
              {error && <p className="text-red-600 dark:text-red-400 text-sm">{error}</p>}
              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={closeForm}
                  className="flex-1 py-2 rounded-md text-sm border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                >
                  {t.creditCards.cancelButton}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-2 rounded-md text-sm bg-indigo-600 hover:bg-indigo-500 text-white font-medium transition-colors disabled:opacity-50"
                >
                  {saving ? t.creditCards.savingLabel : t.creditCards.saveButton}
                </button>
              </div>
            </form>
          </div>
        </ModalBackdrop>
      )}
    </div>
  );
};

export default CreditCardManager;
