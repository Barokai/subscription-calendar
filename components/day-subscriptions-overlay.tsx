import React from 'react';
import { formatIsoDate } from "@/lib/dates";
import { Subscription } from '@/lib/subscriptions';
import { Income } from '@/lib/incomes';
import type { CreditCard } from '@/lib/credit-cards';
import type { CardPurchase } from '@/lib/card-purchases';
import type { PurchaseCategory } from '@/lib/purchase-categories';
import ModalBackdrop from './modal-backdrop';
import PurchaseList from './PurchaseList';
import { type CardBill, getCardColor, getDebitDate, getSubscriptionCard } from '@/lib/card-bills';
import { normalizeCurrency } from '@/lib/exchange-rates';
import { toIsoDate } from '@/lib/frequency-utils';
import { renderSubscriptionIcon } from './icon-utils';
import { INCOME_CATEGORY } from "@/lib/entry-symbols";
import { useEscapeKey } from '@/hooks/useEscapeKey';
import { useI18n } from '@/lib/i18n';

interface DaySubscriptionsOverlayProps {
  day: number;
  month: number;
  year: number;
  subscriptions: Subscription[];
  incomes: Income[];
  /** In euros */
  expenseTotal: number;
  incomeTotal: number;
  bills: CardBill[];
  purchases: CardPurchase[];
  allPurchases: CardPurchase[];
  creditCards: CreditCard[];
  userLocale: string;
  isDarkMode: boolean;
  onClose: () => void;
  onRemovePurchase: (id: string) => Promise<void>;
  onPurchaseCategoryChange: (ids: string[], category: PurchaseCategory) => Promise<void>;
  onSubscriptionClick: (subscription: Subscription, event: React.MouseEvent) => void;
  onIncomeClick: (income: Income, event: React.MouseEvent) => void;
}

const DaySubscriptionsOverlay: React.FC<DaySubscriptionsOverlayProps> = ({
  day,
  month,
  year,
  subscriptions,
  incomes,
  expenseTotal,
  incomeTotal,
  bills,
  purchases,
  allPurchases,
  creditCards,
  userLocale,
  isDarkMode,
  onClose,
  onRemovePurchase,
  onPurchaseCategoryChange,
  onSubscriptionClick,
  onIncomeClick,
}) => {
  const { t, tpl } = useI18n();

  useEscapeKey(onClose, true);

  const displayDate = new Date(year, month, day).toLocaleDateString(userLocale, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  const formatDate = (iso: string) =>
    formatIsoDate(iso, userLocale, { day: '2-digit', month: '2-digit' });

  const fmtAmt = (n: number, currency: string) =>
    n.toLocaleString(userLocale, { style: 'currency', currency: normalizeCurrency(currency) });

  const panelBg = isDarkMode ? 'bg-gray-800 text-white' : 'bg-white text-gray-800';
  const rowBg   = isDarkMode ? 'bg-gray-700' : 'bg-gray-100';
  const labelCls = isDarkMode ? 'text-gray-300' : 'text-gray-600';

  return (
    <ModalBackdrop onClose={onClose} panelClassName="sm:max-w-lg">
      <div
        className={`flex flex-col ${panelBg}`}
        style={{ maxHeight: '80vh' }}
        data-component="day-subscriptions-overlay"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 pt-4 pb-3 border-b border-gray-200 dark:border-gray-700 flex-shrink-0">
          <div className="flex-1 min-w-0">
            <h3 className="text-base font-semibold truncate">{displayDate}</h3>
            <div className="flex gap-3 mt-0.5">
              {expenseTotal > 0 && (
                <span className="text-xs font-medium text-red-700 dark:text-red-300">
                  −{fmtAmt(expenseTotal, 'EUR')}
                </span>
              )}
              {incomeTotal > 0 && (
                <span className="text-xs font-medium text-green-800 dark:text-green-400">
                  +{fmtAmt(incomeTotal, 'EUR')}
                </span>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            className="ml-3 w-8 h-8 flex-shrink-0 flex items-center justify-center rounded-full hover:bg-gray-600/40 transition-colors"
            aria-label={t.overlay.closeButton}
          >
            ✕
          </button>
        </div>

        {/* Scrollable content */}
        <div className="overflow-y-auto flex-1 px-4 py-3 space-y-4">

          {/* Expenses section */}
          {subscriptions.length > 0 && (
            <div>
              <p className={`text-xs font-semibold uppercase tracking-wide mb-2 ${labelCls}`}>
                {t.overlay.expensesLabel}
              </p>
              <div className="space-y-2">
                {subscriptions.map((sub) => {
                  const card = getSubscriptionCard(sub, creditCards);
                  return (
                  <button
                    key={sub.id}
                    type="button"
                    className={`block w-full text-left p-3 rounded-lg ${rowBg} cursor-pointer hover:opacity-90 transition-opacity`}
                    onClick={(e) => { onClose(); onSubscriptionClick(sub, e); }}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 flex-shrink-0">
                        {renderSubscriptionIcon(sub.name, sub.color, 'w-full h-full', sub.category)}
                      </div>
                      <div className="min-w-0">
                        <div className="font-medium truncate">{sub.name}</div>
                        <div className={`text-sm ${labelCls}`}>
                          {sub.amount.toLocaleString(userLocale, {
                            style: 'currency',
                            currency: normalizeCurrency(sub.currency),
                          })}
                        </div>
                        {card && (
                          <div className="text-xs truncate">
                            <span style={{ color: getCardColor(card, creditCards) }} aria-hidden="true">●</span>{" "}{tpl(t.overlay.debitedOn, {
                              name: card.name,
                              date: formatDate(getDebitDate(toIsoDate(year, month, day), card)),
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Single purchases from card statements */}
          {purchases.length > 0 && (
            <div data-component="card-purchases">
              <p className={`text-xs font-semibold uppercase tracking-wide mb-2 ${labelCls}`}>
                {t.overlay.purchasesLabel}
              </p>
              <PurchaseList
                purchases={purchases}
                allPurchases={allPurchases}
                creditCards={creditCards}
                isDarkMode={isDarkMode}
                formatAmount={fmtAmt}
                formatDate={formatDate}
                onRemove={onRemovePurchase}
                onCategoryChange={onPurchaseCategoryChange}
              />
            </div>
          )}

          {/* Card bills debited on this day */}
          {bills.map((bill) => (
            <div key={bill.card.id} data-component="card-bill">
              <p className={`text-xs font-semibold uppercase tracking-wide mb-2 ${labelCls}`}>
                {tpl(t.overlay.cardBillLabel, { name: bill.card.name })}
              </p>
              <div
                className={`p-3 rounded-lg ${rowBg}`}
                style={{ borderLeft: `4px solid ${getCardColor(bill.card, creditCards)}` }}
              >
                <div className="flex justify-between gap-3 font-medium">
                  <span>{tpl(t.overlay.cardBillCount, { count: bill.items.length })}</span>
                  <span>{fmtAmt(bill.total, bill.items[0].currency)}</span>
                </div>
                <ul className={`mt-2 space-y-1 text-sm ${labelCls}`}>
                  {bill.items.map(({ key, name, amount, currency, date }) => (
                    <li key={key} className="flex justify-between gap-3">
                      <span className="truncate">{formatDate(date)} {name}</span>
                      <span className="flex-shrink-0">{fmtAmt(amount, currency)}</span>
                    </li>
                  ))}
                </ul>
                <p className={`mt-2 text-xs italic ${labelCls}`}>{t.overlay.cardBillNote}</p>
              </div>
            </div>
          ))}

          {/* Income section */}
          {incomes.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide mb-2 text-green-800 dark:text-green-400">
                {t.overlay.incomeLabel}
              </p>
              <div className="space-y-2">
                {incomes.map((inc) => (
                  <button
                    key={inc.id}
                    type="button"
                    className={`block w-full text-left p-3 rounded-lg ${rowBg} cursor-pointer hover:opacity-90 transition-opacity`}
                    onClick={(e) => { onClose(); onIncomeClick(inc, e); }}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 flex-shrink-0">
                        {renderSubscriptionIcon(inc.name, null, 'w-full h-full', INCOME_CATEGORY)}
                      </div>
                      <div className="min-w-0">
                        <div className="font-medium truncate">{inc.name}</div>
                        <div className="text-sm text-green-800 dark:text-green-400">
                          +{inc.amount.toLocaleString(userLocale, {
                            style: 'currency',
                            currency: normalizeCurrency(inc.currency),
                          })}
                        </div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </ModalBackdrop>
  );
};

export default DaySubscriptionsOverlay;
