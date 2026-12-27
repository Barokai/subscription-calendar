"use client";

import React, { useMemo } from "react";
import type { CardPurchase } from "@/lib/card-purchases";
import { getHealthRefunds } from "@/lib/health-refunds";
import { ROW_STYLE } from "@/lib/row-style";
import { useI18n } from "@/lib/i18n";
import type { Subscription } from "@/lib/subscriptions";
import { formatISODate } from "./date-utils";

interface HealthRefundsProps {
  /** In euros */
  purchases: CardPurchase[];
  /** In euros */
  subscriptions: Subscription[];
  year: number;
  isDarkMode: boolean;
  userLocale: string;
}

const CELL = "py-1.5 pl-2 sm:pl-3 text-right";

/** Premiums and refunds per health insurer, and which bills they paid back. */
export default function HealthRefunds({
  purchases, subscriptions, year, isDarkMode, userLocale,
}: HealthRefundsProps) {
  const { t, tpl } = useI18n();
  const todayIso = formatISODate(new Date());
  const { insurers, bills, unassigned } = useMemo(
    () => getHealthRefunds(purchases, subscriptions, year, todayIso),
    [purchases, subscriptions, year, todayIso]
  );
  if (insurers.length === 0) {
    return null;
  }

  const format = (amount: number) => amount.toLocaleString(userLocale, { style: "currency", currency: "EUR" });
  const formatDate = (iso: string) =>
    new Date(`${iso}T00:00:00`).toLocaleDateString(userLocale, { day: "2-digit", month: "2-digit", year: "2-digit" });
  const formatShare = (part: number, whole: number) => (part / whole).toLocaleString(userLocale, { style: "percent" });
  const border = isDarkMode ? "border-gray-700" : "border-gray-200";
  const muted = isDarkMode ? "text-gray-400" : "text-gray-600";
  const paid = bills.reduce((sum, bill) => sum + bill.amount, 0);
  const refunded = bills.reduce((sum, bill) => sum + bill.refunded, 0);

  return (
    <section className={`rounded-lg border p-4 ${border} ${isDarkMode ? "bg-gray-800" : "bg-white"}`}>
      <h2 className="text-lg font-semibold">{tpl(t.healthRefunds.title, { year })}</h2>
      <p className={`text-xs mb-3 ${muted}`}>{t.healthRefunds.hint}</p>
      <table className="w-full text-xs sm:text-sm">
        <thead>
          <tr className={`border-b ${border}`}>
            <th scope="col" className="py-1.5 text-left font-medium">{t.healthRefunds.insurer}</th>
            {[t.healthRefunds.premiums, t.healthRefunds.refunded, t.healthRefunds.share].map((label) => (
              <th key={label} scope="col" className={`${CELL} font-medium`}>{label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {insurers.map(({ name, premiums, refunded: amount }) => (
            <tr key={name} className={`border-b ${border} ${ROW_STYLE}`}>
              <th scope="row" className="py-1.5 text-left font-normal">{name}</th>
              {[premiums > 0 ? format(premiums) : "–", format(amount), premiums > 0 ? formatShare(amount, premiums) : "–"].map(
                (text, i) => <td key={i} className={`${CELL} whitespace-nowrap tabular-nums`}>{text}</td>
              )}
            </tr>
          ))}
        </tbody>
      </table>

      {bills.length > 0 && (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer">
            <span className="font-medium">{tpl(t.healthRefunds.bills, { count: bills.length })}</span>
            <span className="float-right font-semibold">{format(paid - refunded)}</span>
            <span className={`block text-xs ${muted}`}>
              {tpl(t.healthRefunds.billsSummary, {
                paid: format(paid), refunded: format(refunded), share: formatShare(refunded, paid),
              })}
            </span>
          </summary>
          <ul className="mt-2 text-xs">
            {bills.map((bill) => (
              <li key={bill.id} className={`px-2 py-1.5 border-b last:border-b-0 ${border} ${ROW_STYLE}`}>
                <span className="flex justify-between gap-2">
                  <span className="truncate">{formatDate(bill.date)} · {bill.name}</span>
                  <span className="tabular-nums whitespace-nowrap">{format(bill.amount)}</span>
                </span>
                <span className={`flex justify-between gap-2 ${muted}`}>
                  <span>{bill.refunds.map(({ insurer, amount }) => `${insurer} ${format(amount)}`).join(" + ")}</span>
                  <span className="whitespace-nowrap">
                    {bill.amount - bill.refunded < 0.005
                      ? `✓ ${t.healthRefunds.fullyRefunded}`
                      : tpl(t.healthRefunds.remaining, { amount: format(bill.amount - bill.refunded) })}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
      {unassigned.count > 0 && (
        <p className={`mt-3 text-xs ${muted}`}>
          {tpl(t.healthRefunds.unassigned, { count: unassigned.count, amount: format(unassigned.amount) })}
        </p>
      )}
    </section>
  );
}
