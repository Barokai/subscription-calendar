import React, { useState } from "react";
import { getErrorText } from "@/lib/error-text";
import { Subscription } from "@/lib/subscriptions";
import { normalizeCurrency } from "@/lib/exchange-rates";
import { formatISODate, parseDate } from "./date-utils";
import { getFrequencyLabel } from "@/lib/frequency-labels";
import { getNextPaymentDate, hasDayInterval } from "@/lib/frequency-utils";
import DetailPopup from "./DetailPopup";
import { renderSubscriptionIcon } from "./icon-utils";
import { getServiceColor } from "@/lib/icons";
import { useI18n } from "@/lib/i18n";

interface SubscriptionDetailProps {
  subscription: Subscription;
  position: { x: number; y: number };
  isDarkMode: boolean;
  userLocale: string;
  calculateTotalSpent: (subscription: Subscription) => string;
  positionType?: "hover" | "click";
  onClose?: () => void;
  onEdit?: (sub: Subscription) => void;
  onDelete?: (id: string) => Promise<void>;
  readOnlyLabel?: string;
}

const SubscriptionDetail: React.FC<SubscriptionDetailProps> = ({
  subscription,
  position,
  isDarkMode,
  userLocale,
  calculateTotalSpent,
  positionType = "hover",
  onClose,
  onEdit,
  onDelete,
  readOnlyLabel,
}) => {
  const { t, tpl } = useI18n();
  const [error, setError] = useState<string | null>(null);

  if (!subscription) {
    return null;
  }

  const nextPaymentIso = getNextPaymentDate(subscription, formatISODate(new Date()));

  // Parse the start date using our locale-aware function
  const startDate = parseDate(subscription.startDate, userLocale);

  const formattedNextPayment = nextPaymentIso
    ? new Date(`${nextPaymentIso}T00:00:00`).toLocaleDateString(userLocale, {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      })
    : "–";

  // Format the start date according to user locale
  const formattedStartDate = startDate.toLocaleDateString(userLocale, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  return (
    <DetailPopup
      position={position}
      isDarkMode={isDarkMode}
      borderColor={`#${getServiceColor(subscription.name, subscription.color)}`}
      onClose={positionType === "click" ? onClose : undefined}
      error={error}
    >
      <div className="flex items-center mb-4">
        <div className="w-8 h-8 mr-3 flex-shrink-0">
          {renderSubscriptionIcon(subscription.name, subscription.color, "w-full h-full", subscription.category)}
        </div>
        <h3 className="text-lg font-bold">{subscription.name}</h3>
        {readOnlyLabel && (
          <span className="ml-2 text-[10px] uppercase tracking-wide text-amber-700 dark:text-amber-400 border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 rounded">
            {readOnlyLabel}
          </span>
        )}
        <div className="ml-auto text-lg font-bold">
          {subscription.amount.toLocaleString(userLocale, {
            style: "currency",
            currency: normalizeCurrency(subscription.currency),
          })}
        </div>
      </div>

      <div className="space-y-2 mb-2 text-sm">
        <div className="flex justify-between">
          <span>
            {hasDayInterval(subscription.frequency)
              ? new Date(`${subscription.startDate}T00:00:00`).toLocaleDateString(userLocale, { weekday: "long" })
              : tpl(t.subscriptionDetail.billingDay, { day: subscription.dayOfMonth })}
          </span>
          <span>{tpl(t.subscriptionDetail.frequency, { freq: getFrequencyLabel(t, subscription.frequency || "monthly") })}</span>
        </div>
        <div className="flex justify-between">
          <span>{tpl(t.subscriptionDetail.nextPayment, { date: formattedNextPayment })}</span>
          <span>{tpl(t.subscriptionDetail.since, { date: formattedStartDate })}</span>
        </div>
        {subscription.category && (
          <div className="flex justify-between">
            <span>{t.subscriptionDetail.category}:</span>
            <span className="text-gray-600 dark:text-gray-400">{subscription.category}</span>
          </div>
        )}
        <div
          className="flex justify-between border-t pt-1 mt-1"
          style={{ borderColor: `#${getServiceColor(subscription.name, subscription.color)}40` }}
        >
          <span>{t.subscriptionDetail.totalSpent}:</span>
          <span>{calculateTotalSpent(subscription)}</span>
        </div>
      </div>

      {positionType === "click" && (onEdit || onDelete) && (
        <div className="flex gap-2 mt-3 pt-2 border-t border-gray-200 dark:border-gray-700">
          {onEdit && (
            <button
              onClick={() => onEdit(subscription)}
              className="flex-1 py-2 sm:py-1 text-sm sm:text-xs rounded bg-blue-600 hover:bg-blue-500 text-white transition-colors"
            >
              {t.subscriptionDetail.editButton}
            </button>
          )}
          {onDelete && (
            <button
              onClick={() => {
                if (confirm(tpl(t.subscriptionDetail.deleteConfirm, { name: subscription.name }))) {
                  setError(null);
                  onDelete(subscription.id).catch((err) => setError(getErrorText(err, t, t.overlay.deleteFailed)));
                }
              }}
              className="flex-1 py-2 sm:py-1 text-sm sm:text-xs rounded bg-red-700 hover:bg-red-600 text-white transition-colors"
            >
              {t.subscriptionDetail.deleteButton}
            </button>
          )}
        </div>
      )}
    </DetailPopup>
  );
};

export default SubscriptionDetail;
