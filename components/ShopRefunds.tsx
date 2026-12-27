"use client";

import React, { useMemo, useState } from "react";
import type { CardPurchase } from "@/lib/card-purchases";
import type { CreditCard } from "@/lib/credit-cards";
import { useI18n } from "@/lib/i18n";
import { getShopRefunds, type RefundTotals } from "@/lib/purchase-categories";
import { ROW_STYLE } from "@/lib/row-style";

interface ShopRefundsProps {
  /** In euros */
  purchases: CardPurchase[];
  creditCards: CreditCard[];
  year: number;
  isDarkMode: boolean;
  userLocale: string;
}

// Phones have no room for the last column, what remains
const CELL = "py-1.5 pl-2 sm:pl-3 text-right last:hidden sm:last:table-cell";

/** What a shop refunded in a year, per card, from the bank account and in total. */
export default function ShopRefunds({ purchases, creditCards, year, isDarkMode, userLocale }: ShopRefundsProps) {
  const { t, tpl } = useI18n();
  const [chosenName, setChosenName] = useState<string | null>(null);
  const shops = useMemo(
    () => getShopRefunds(purchases.filter((purchase) => purchase.purchaseDate.startsWith(`${year}-`))),
    [purchases, year]
  );
  // The chosen shop may have no refunds in another year
  const shop = shops.find(({ name }) => name === chosenName) ?? shops[0];
  if (!shop) {
    return null;
  }

  const format = (amount: number) => amount.toLocaleString(userLocale, { style: "currency", currency: "EUR" });
  const formatShare = ({ spent, refunded }: RefundTotals) =>
    spent > 0 ? (refunded / spent).toLocaleString(userLocale, { style: "percent" }) : "–";
  const getSourceName = (cardId: string | null) =>
    cardId === null ? t.bankPurchases.account : creditCards.find((card) => card.id === cardId)?.name ?? "–";
  const renderCells = (totals: RefundTotals) =>
    [format(totals.spent), format(totals.refunded), formatShare(totals), format(totals.spent - totals.refunded)].map(
      (text, i) => <td key={i} className={`${CELL} whitespace-nowrap tabular-nums`}>{text}</td>
    );
  const border = isDarkMode ? "border-gray-700" : "border-gray-200";

  return (
    <section className={`rounded-lg border p-4 ${border} ${isDarkMode ? "bg-gray-800" : "bg-white"}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">{tpl(t.shopRefunds.title, { year })}</h2>
        <select
          className={`px-2 py-1 rounded-md border text-sm ${
            isDarkMode ? "bg-gray-800 border-gray-600 text-white" : "bg-white border-gray-300 text-gray-900"
          }`}
          aria-label={t.shopRefunds.shopLabel}
          value={shop.name}
          onChange={(e) => setChosenName(e.target.value)}
        >
          {shops.map(({ name }) => <option key={name} value={name}>{name}</option>)}
        </select>
      </div>
      <p className={`text-xs mb-3 ${isDarkMode ? "text-gray-400" : "text-gray-600"}`}>{t.shopRefunds.hint}</p>
      <div className="overflow-x-auto">
        <table className="w-full text-xs sm:text-sm">
          <thead>
            <tr className={`border-b ${border}`}>
              <th scope="col" className="py-1.5 text-left font-medium">{t.shopRefunds.source}</th>
              {[t.shopRefunds.spent, t.shopRefunds.refunded, t.shopRefunds.share, t.shopRefunds.kept].map((label) => (
                <th key={label} scope="col" className={`${CELL} font-medium`}>{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shop.sources.map((source) => (
              <tr key={source.creditCardId ?? "bank"} className={`border-b ${border} ${ROW_STYLE}`}>
                <th scope="row" className="py-1.5 text-left font-normal">{getSourceName(source.creditCardId)}</th>
                {renderCells(source)}
              </tr>
            ))}
          </tbody>
          {shop.sources.length > 1 && (
            <tfoot>
              <tr className="font-semibold">
                <th scope="row" className="py-1.5 text-left">{t.shopRefunds.total}</th>
                {renderCells(shop)}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </section>
  );
}
