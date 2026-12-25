import React from 'react';
import { Subscription } from '@/lib/subscriptions';
import type { CardPurchase } from '@/lib/card-purchases';
import { getPaymentDays } from '@/lib/frequency-utils';
import { renderSubscriptionIcon } from './icon-utils';
import { useI18n } from '@/lib/i18n';

interface MonthlySummaryTableProps {
  subscriptions: Subscription[];
  /** Card purchases of this month */
  purchases: CardPurchase[];
  month: number;
  year: number;
  userLocale: string;
  isDarkMode: boolean;
  onSubscriptionClick: (subscription: Subscription, event: React.MouseEvent) => void;
  onSubscriptionHover?: (subscription: Subscription, event: React.MouseEvent) => void;
  onSubscriptionLeave?: () => void;
  onDayClick?: (day: number, month: number, year: number, subscriptions: Subscription[]) => void;
}

const MonthlySummaryTable: React.FC<MonthlySummaryTableProps> = ({
  subscriptions,
  purchases,
  month,
  year,
  userLocale,
  isDarkMode,
  onSubscriptionClick,
  onSubscriptionHover,
  onSubscriptionLeave,
  onDayClick,
}) => {
  const { t, tpl } = useI18n();
  const purchasesByDay: Record<number, CardPurchase[]> = {};
  purchases.forEach((purchase) => {
    (purchasesByDay[Number(purchase.purchaseDate.slice(8))] ??= []).push(purchase);
  });
  // Group subscriptions by day of month, filtering by frequency
  const subscriptionsByDay: Record<number, Subscription[]> = {};
  
  // Initialize all days of the month
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  for (let day = 1; day <= daysInMonth; day++) {
    subscriptionsByDay[day] = [];
  }
  
  // Populate with actual subscriptions that should appear in this month
  subscriptions.forEach(subscription => {
    getPaymentDays(subscription, month, year).forEach(day => subscriptionsByDay[day].push(subscription));
  });
  
  // Calculate daily totals - using actual amounts, not monthly equivalents
  const dailyTotals: Record<number, number> = {};
  Object.entries(subscriptionsByDay).forEach(([day, subs]) => {
    dailyTotals[Number(day)] = 
      subs.reduce((sum, sub) => sum + sub.amount, 0) +
      (purchasesByDay[Number(day)] ?? []).reduce((sum, purchase) => sum + purchase.amount, 0);
  });
  
  // Get currency for formatting
  const currency = subscriptions.length > 0 
    ? subscriptions[0].currency.replace("€", "EUR") 
    : "USD";
  
  // Format currency amount
  const formatCurrency = (amount: number): string => {
    return amount.toLocaleString(userLocale, {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  };
  
  // Filter to only show days with subscriptions
  const activeDays = Object.entries(subscriptionsByDay)
    .filter(([day, subs]) => subs.length > 0 || purchasesByDay[Number(day)])
    .map(([day,]) => Number(day))
    .sort((a, b) => a - b);
  
  return (
    <div className={`mt-6 rounded-lg overflow-hidden border ${
      isDarkMode ? 'border-gray-700' : 'border-gray-200'
    }`}>
      <h2 className={`text-lg font-semibold p-3 ${
        isDarkMode ? 'bg-gray-800' : 'bg-gray-100'
      }`}>
        {t.summaryTable.title}
      </h2>
      
      <div className="overflow-x-auto">
        <table className="min-w-full">
          <thead className={`${
            isDarkMode ? 'bg-gray-700 text-gray-200' : 'bg-gray-200 text-gray-700'
          }`}>
            <tr>
              <th className="py-2 px-3 text-left text-xs font-medium uppercase tracking-wider">
                {t.summaryTable.dayHeader}
              </th>
              <th className="py-2 px-3 text-left text-xs font-medium uppercase tracking-wider">
                {t.summaryTable.subscriptionsHeader}
              </th>
              <th className="py-2 px-3 text-right text-xs font-medium uppercase tracking-wider">
                {t.summaryTable.amountHeader}
              </th>
            </tr>
          </thead>
          <tbody className={`${isDarkMode ? 'divide-y divide-gray-700' : 'divide-y divide-gray-200'}`}>
            {activeDays.length > 0 ? (
              activeDays.map(day => (
                <tr 
                  key={day} 
                  className={`${isDarkMode ? 'bg-gray-800' : 'bg-white'} cursor-pointer hover:bg-opacity-90`}
                  onClick={() => onDayClick && onDayClick(day, month, year, subscriptionsByDay[day])}
                >
                  <td className="py-3 px-3 whitespace-nowrap text-sm font-medium">
                    {day}
                  </td>
                  <td className="py-3 px-3">
                    <div className="flex flex-wrap gap-1">
                      {subscriptionsByDay[day].map(subscription => (
                        <div
                          key={subscription.id}
                          data-subscription-icon="true"
                          onClick={(e: React.MouseEvent) => {
                            e.stopPropagation(); // Prevent row click when clicking on an icon
                            onSubscriptionClick(subscription, e);
                          }}
                          onMouseEnter={(e: React.MouseEvent) => {
                            if (onSubscriptionHover) {
                              e.stopPropagation();
                              onSubscriptionHover(subscription, e);
                            }
                          }}
                          onMouseLeave={onSubscriptionLeave}
                          className="w-6 h-6 cursor-pointer hover:scale-110 transition-transform"
                          title={subscription.name}
                        >
                          {renderSubscriptionIcon(subscription.name, subscription.color, "w-full h-full")}
                        </div>
                      ))}
                      {purchasesByDay[day] && (
                        <span className="text-xs leading-6">
                          🛒 {tpl(t.summaryTable.purchases, { count: purchasesByDay[day].length })}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap text-sm font-medium text-right">
                    {formatCurrency(dailyTotals[day])}
                  </td>
                </tr>
              ))
            ) : (
              <tr className={isDarkMode ? 'bg-gray-800' : 'bg-white'}>
                <td colSpan={3} className="py-3 px-3 text-center text-sm italic">
                  {t.summaryTable.noSubscriptionsEmpty}
                </td>
              </tr>
            )}
          </tbody>
          <tfoot className={`${
            isDarkMode ? 'bg-gray-700 text-gray-200' : 'bg-gray-100 text-gray-700'
          }`}>
            <tr>
              <th className="py-2 px-3 text-left text-xs font-medium" colSpan={2}>
                {t.summaryTable.monthlyTotal}
              </th>
              <th className="py-2 px-3 text-right text-xs font-medium">
                {formatCurrency(
                  Object.values(dailyTotals).reduce((sum, amount) => sum + amount, 0)
                )}
              </th>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
};

export default MonthlySummaryTable;
