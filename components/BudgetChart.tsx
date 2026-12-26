"use client";

import { useState } from "react";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { BUDGET_GROUPS, BUDGET_TARGETS, getBudget, type BudgetGroup, type BudgetItem, type YearOverview } from "@/lib/budget";
import { useI18n } from "@/lib/i18n";
import ModalBackdrop from "./modal-backdrop";

interface BudgetChartProps {
  /** Expenses of the month in euros */
  items: BudgetItem[];
  income: number;
  expenses: number;
  /** The month (0-based) and year of the values above */
  month: number;
  year: number;
  getYear: (year: number) => YearOverview;
  userLocale: string;
  isDarkMode: boolean;
  onGroupChange: (key: string, group: BudgetGroup) => void;
  onClose: () => void;
}

const GROUP_COLORS: Record<BudgetGroup, string> = { needs: "#3b82f6", wants: "#f59e0b", savings: "#22c55e" };
const SPENT_COLOR = "#ef4444";

interface Part {
  value: number;
  color: string;
}

/** A ring whose parts fill it in the order given; `total` is the full circle. */
function Ring({ parts, total, radius, width }: { parts: Part[]; total: number; radius: number; width: number }) {
  const lengths = parts.map((part) => (total > 0 ? (Math.max(part.value, 0) / total) * 100 : 0));
  return (
    <>
      <circle cx="50" cy="50" r={radius} fill="none" strokeWidth={width} className="stroke-gray-200 dark:stroke-gray-700" />
      {parts.map((part, i) => (
        <circle
          key={part.color}
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke={part.color}
          strokeWidth={width}
          pathLength={100}
          strokeDasharray={`${lengths[i]} ${100 - lengths[i]}`}
          strokeDashoffset={-lengths.slice(0, i).reduce((sum, length) => sum + length, 0)}
          transform="rotate(-90 50 50)"
        />
      ))}
    </>
  );
}

/** Income and expenses of each month as two bars, with what is left. */
function Months({ overview, year, userLocale, muted }: { overview: YearOverview; year: number; userLocale: string; muted: string }) {
  const { t, tpl } = useI18n();
  const max = Math.max(1, ...overview.months.flatMap((month) => [month.income, month.expenses]));
  const format = (amount: number) =>
    amount.toLocaleString(userLocale, { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

  return (
    <>
      <h3 className="mt-5 font-semibold">{t.budgetChart.monthsTitle}</h3>
      <p className={`text-xs mb-2 ${muted}`}>{t.budgetChart.monthsHint}</p>
      <p className="flex gap-4 text-xs mb-2">
        {[
          { label: t.nav.income, color: GROUP_COLORS.savings },
          { label: t.nav.expenses, color: SPENT_COLOR },
        ].map(({ label, color }) => (
          <span key={label} className="flex items-center gap-1">
            <span className="w-3 h-3 rounded-full" style={{ backgroundColor: color }} />
            {label}
          </span>
        ))}
      </p>
      <ul className="space-y-1.5">
        {overview.months.map(({ income, expenses }, i) => {
          const name = new Date(year, i, 1).toLocaleDateString(userLocale, { month: "short" });
          const left = income - expenses;
          return (
            <li key={i} className="flex items-center gap-2 text-xs">
              <span className="w-8 flex-shrink-0">{name}</span>
              <span
                role="img"
                aria-label={tpl(t.budgetChart.monthBars, { income: format(income), expenses: format(expenses) })}
                title={tpl(t.budgetChart.monthBars, { income: format(income), expenses: format(expenses) })}
                className="flex-1 min-w-0 space-y-0.5"
              >
                <span className="block h-1.5 rounded-r" style={{ width: `${(income / max) * 100}%`, backgroundColor: GROUP_COLORS.savings }} />
                <span className="block h-1.5 rounded-r" style={{ width: `${(expenses / max) * 100}%`, backgroundColor: SPENT_COLOR }} />
              </span>
              <span className="w-20 text-right whitespace-nowrap font-medium">
                {left > 0 ? "+" : ""}
                {format(left)}
              </span>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** Income against expenses of a month or a year, and how it splits up by the 50/30/20 rule. */
export default function BudgetChart({
  items: monthItems,
  income: monthIncome,
  expenses: monthExpenses,
  month,
  year: monthYear,
  getYear,
  userLocale,
  isDarkMode,
  onGroupChange,
  onClose,
}: BudgetChartProps) {
  const { t, tpl } = useI18n();
  useEscapeKey(onClose, true);
  // The year shown, or null for the month
  const [year, setYear] = useState<number | null>(null);
  const overview = year === null ? null : getYear(year);
  const { items, income, expenses } = overview ?? { items: monthItems, income: monthIncome, expenses: monthExpenses };

  const format = (amount: number) => amount.toLocaleString(userLocale, { style: "currency", currency: "EUR" });
  const percent = (share: number) => `${Math.round(share)} %`;

  const left = income - expenses;
  const budget = getBudget(items, income);
  // Overspending makes the parts longer than the income
  const budgetTotal = Math.max(income, budget[0].amount + budget[1].amount);
  const muted = isDarkMode ? "text-gray-400" : "text-gray-600";
  const centerText = "fill-gray-900 dark:fill-white";

  return (
    <ModalBackdrop onClose={onClose} panelClassName="max-w-lg">
      <div className={`p-5 ${isDarkMode ? "bg-gray-800 text-white" : "bg-white text-gray-800"}`}>
        <div className="flex items-center mb-4">
          <h2 className="text-lg font-bold flex-1">{t.budgetChart.title}</h2>
          <button type="button" aria-label={t.budgetChart.closeButton} onClick={onClose} className={`${muted} ml-2`}>✕</button>
        </div>

        <div className="flex items-center gap-2 mb-4 text-sm">
          {[
            { label: t.budgetChart.monthView, selected: year === null, value: null },
            { label: t.budgetChart.yearView, selected: year !== null, value: year ?? monthYear },
          ].map((view) => (
            <button
              key={view.label}
              type="button"
              aria-pressed={view.selected}
              onClick={() => setYear(view.value)}
              className={`rounded-full px-3 py-1 ${view.selected ? "bg-blue-600 text-white" : muted}`}
            >
              {view.label}
            </button>
          ))}
          <span className="flex-1" />
          {year === null ? (
            <span className="font-medium">
              {new Date(monthYear, month, 1).toLocaleDateString(userLocale, { month: "long", year: "numeric" })}
            </span>
          ) : (
            <>
              <button type="button" aria-label={t.budgetChart.previousYear} onClick={() => setYear(year - 1)} className="px-2">‹</button>
              <span className="font-medium">{year}</span>
              <button type="button" aria-label={t.budgetChart.nextYear} onClick={() => setYear(year + 1)} className="px-2">›</button>
            </>
          )}
        </div>

        <div className="flex items-center gap-4">
          <svg aria-hidden="true" viewBox="0 0 100 100" className="w-28 h-28 sm:w-40 sm:h-40 flex-shrink-0">
            <Ring
              parts={[
                { value: Math.min(expenses, income || expenses), color: SPENT_COLOR },
                { value: left, color: GROUP_COLORS.savings },
              ]}
              total={income || expenses}
              radius={40}
              width={14}
            />
            {income > 0 && (
              <text x="50" y="50" textAnchor="middle" dominantBaseline="middle" className={`font-bold ${centerText}`} style={{ fontSize: "13px" }}>
                {percent((expenses / income) * 100)}
              </text>
            )}
          </svg>
          <dl className="flex-1 min-w-0 text-sm space-y-1">
            {[
              { label: t.nav.income, amount: income, color: undefined },
              { label: t.nav.expenses, amount: expenses, color: SPENT_COLOR },
              { label: left < 0 ? t.budgetChart.overspent : t.nav.left, amount: Math.abs(left), color: left < 0 ? undefined : GROUP_COLORS.savings },
            ].map((row) => (
              <div key={row.label} className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: row.color }} />
                <dt className="flex-1">{row.label}</dt>
                <dd className="font-semibold whitespace-nowrap">{format(row.amount)}</dd>
              </div>
            ))}
          </dl>
        </div>

        <h3 className="mt-5 font-semibold">{t.budgetChart.ruleTitle}</h3>
        {income <= 0 ? (
          <p className={`text-sm ${muted}`}>{year === null ? t.budgetChart.noIncome : t.budgetChart.noIncomeYear}</p>
        ) : (
          <>
            <p className={`text-xs mb-3 ${muted}`}>{year === null ? t.budgetChart.ruleHint : t.budgetChart.ruleHintYear}</p>
            <div className="flex items-center gap-4">
              <svg aria-hidden="true" viewBox="0 0 100 100" className="w-28 h-28 sm:w-40 sm:h-40 flex-shrink-0">
                <Ring
                  parts={budget.map(({ group, amount }) => ({ value: amount, color: GROUP_COLORS[group] }))}
                  total={budgetTotal}
                  radius={40}
                  width={14}
                />
                {/* Thin inner ring: the targets of the rule */}
                <Ring
                  parts={BUDGET_GROUPS.map((group) => ({ value: BUDGET_TARGETS[group], color: GROUP_COLORS[group] }))}
                  total={100}
                  radius={28}
                  width={4}
                />
                <text x="50" y="50" textAnchor="middle" dominantBaseline="middle" className={centerText} style={{ fontSize: "8px" }}>
                  50/30/20
                </text>
              </svg>
              <ul className="flex-1 text-sm space-y-2">
                {budget.map(({ group, amount, share }) => (
                  <li key={group} className="flex items-start gap-2">
                    <span className="w-3 h-3 mt-1 rounded-full flex-shrink-0" style={{ backgroundColor: GROUP_COLORS[group] }} />
                    <span className="flex-1">
                      <span className="block font-medium">{t.budgetChart.groups[group]} {percent(share)}</span>
                      <span className={`block text-xs ${muted}`}>
                        {format(amount)} · {tpl(t.budgetChart.target, { percent: BUDGET_TARGETS[group] })}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}

        {overview && year !== null && <Months overview={overview} year={year} userLocale={userLocale} muted={muted} />}

        {items.length > 0 && (
          <details className="mt-4">
            <summary className="cursor-pointer text-sm font-medium">{t.budgetChart.assignTitle}</summary>
            <p className={`text-xs my-2 ${muted}`}>{t.budgetChart.assignHint}</p>
            <ul className="space-y-1.5">
              {items.map((item) => (
                <li key={item.key} className="flex items-center gap-2 text-sm">
                  <span className="flex-1 truncate">{item.label}</span>
                  <span className={`text-xs whitespace-nowrap ${muted}`}>{format(item.amount)}</span>
                  <select
                    aria-label={tpl(t.budgetChart.groupOf, { name: item.label })}
                    value={item.group}
                    onChange={(event) => onGroupChange(item.key, event.target.value as BudgetGroup)}
                    className={`rounded-md border px-2 py-1 text-xs ${isDarkMode ? "bg-gray-800 border-gray-600" : "bg-gray-50 border-gray-300"}`}
                  >
                    {BUDGET_GROUPS.map((group) => (
                      <option key={group} value={group}>{t.budgetChart.groups[group]}</option>
                    ))}
                  </select>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </ModalBackdrop>
  );
}
