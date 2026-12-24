import React from "react";
import { Subscription } from "@/lib/subscriptions";
import { formatISODate, parseDate } from "./date-utils";
import { getNextPaymentDate, hasDayInterval } from "@/lib/frequency-utils";
import { renderSubscriptionIcon } from "./icon-utils";
import { getServiceColor } from "@/lib/icons";
import { useEscapeKey } from "@/hooks/useEscapeKey";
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
  onDelete?: (id: string) => void;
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
  useEscapeKey(onClose ?? (() => {}), positionType === "click" && !!onClose);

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

  // Determine transform based on position type - moved hover up by 20px
  let transform;
  if (positionType === "hover") {
    transform = "translate(-50%, calc(-100% - 20px))"; // Position higher above for hover
  } else {
    // click
    transform = "translate(-50%, -120%)"; // Default to above for click too
  }

  // Map frequency to localized label using existing subscriptionForm keys
  const localizeFrequency = (freq: string): string => {
    const map: Record<string, string> = {
      monthly: t.subscriptionForm.frequencyMonthly,
      yearly: t.subscriptionForm.frequencyYearly,
      quarterly: t.subscriptionForm.frequencyQuarterly,
      biannually: t.subscriptionForm.frequencyBiannually,
      weekly: t.subscriptionForm.frequencyWeekly,
    };
    return map[freq.toLowerCase()] ?? freq;
  };

  return (
    <div
      className={`fixed z-50 shadow-xl rounded-lg p-4 max-w-xs w-full ${
        isDarkMode ? "bg-gray-800 text-white" : "bg-white text-gray-800"
      }`}
      style={{
        left: `${position.x}px`,
        top: `${position.y}px`,
        border: `2px solid #${getServiceColor(subscription.name, subscription.color)}`,
        transform: transform,
      }}
      data-subscription-detail="true"
      data-component="subscription-detail"
    >
      {positionType === "click" && onClose && (
        <button
          onClick={onClose}
          className="absolute top-1 right-1 w-6 h-6 rounded-full flex items-center justify-center text-gray-500 hover:text-gray-300 hover:bg-gray-700 transition-colors"
          aria-label={t.overlay.closeButton}
        >
          ✕
        </button>
      )}

      <div className="flex items-center mb-4">
        <div className="w-8 h-8 mr-3">
          {renderSubscriptionIcon(subscription.name, subscription.color, "w-full h-full")}
        </div>
        <h3 className="text-lg font-bold">{subscription.name}</h3>
        {readOnlyLabel && (
          <span className="ml-2 text-[10px] uppercase tracking-wide text-amber-400 border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 rounded">
            {readOnlyLabel}
          </span>
        )}
        <div className="ml-auto text-lg font-bold">
          {subscription.amount.toLocaleString(userLocale, {
            style: "currency",
            currency: subscription.currency.replace("€", "EUR") || "EUR",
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
          <span>{tpl(t.subscriptionDetail.frequency, { freq: localizeFrequency(subscription.frequency || "monthly") })}</span>
        </div>
        <div className="flex justify-between">
          <span>{tpl(t.subscriptionDetail.nextPayment, { date: formattedNextPayment })}</span>
          <span>{tpl(t.subscriptionDetail.since, { date: formattedStartDate })}</span>
        </div>
        {subscription.category && (
          <div className="flex justify-between">
            <span>{t.subscriptionDetail.category}:</span>
            <span className="text-gray-400">{subscription.category}</span>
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
        <div className="flex gap-2 mt-3 pt-2 border-t border-gray-700">
          {onEdit && (
            <button
              onClick={() => onEdit(subscription)}
              className="flex-1 py-1 text-xs rounded bg-blue-600 hover:bg-blue-500 text-white transition-colors"
            >
              {t.subscriptionDetail.editButton}
            </button>
          )}
          {onDelete && (
            <button
              onClick={() => {
                if (confirm(tpl(t.subscriptionDetail.deleteConfirm, { name: subscription.name }))) {
                  onDelete(subscription.id);
                }
              }}
              className="flex-1 py-1 text-xs rounded bg-red-700 hover:bg-red-600 text-white transition-colors"
            >
              {t.subscriptionDetail.deleteButton}
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default SubscriptionDetail;
