import React, { useState } from "react";
import { useI18n } from "@/lib/i18n";
import { CENTER, getLabelPoint, getSlicePath, getSlices, RADIUS, type Slice } from "@/lib/pie-slices";

export interface ChartEntry {
  name: string;
  amount: number;
  color: string;
  /** What a category consists of; it can be opened in the list */
  items?: ChartEntry[];
}

interface PieChartProps {
  entries: ChartEntry[];
  /** Written into the middle */
  total: string;
  totalClassName: string;
  formatAmount: (amount: number) => string;
}

/** Smaller slices have no room for their percentage */
const MIN_LABELLED_PERCENTAGE = 8;

const muted = "text-gray-600 dark:text-gray-400";

const Dot: React.FC<{ color: string; className: string }> = ({ color, className }) => (
  <span className={`rounded-full flex-shrink-0 ${className}`} style={{ backgroundColor: color }} />
);

const PieSlice: React.FC<{
  slice: Slice<ChartEntry>;
  index: number;
  isHighlighted: boolean;
  onHighlight: (isOver: boolean) => void;
}> = ({ slice, index, isHighlighted, onHighlight }) => {
  const label = getLabelPoint(slice);
  return (
    <g>
      <path
        d={getSlicePath(slice)}
        fill={slice.item.color}
        className="hover:opacity-90"
        style={{
          animation: `fadeIn 0.3s ease-out ${index * 0.1}s forwards`,
          opacity: 0,
          transform: isHighlighted ? "scale(1.05)" : "scale(1)",
          transformOrigin: `${CENTER}px ${CENTER}px`,
          transition: "transform 0.2s ease",
        }}
        onMouseEnter={() => onHighlight(true)}
        onMouseLeave={() => onHighlight(false)}
      />
      {slice.percentage > MIN_LABELLED_PERCENTAGE && (
        <g
          className="pointer-events-none"
          style={{ animation: `fadeSlideIn 0.5s ease-out ${0.3 + index * 0.1}s forwards`, opacity: 0 }}
        >
          <circle cx={label.x} cy={label.y} r="10" className="fill-white/80 dark:fill-gray-900/80" />
          <text
            x={label.x}
            y={label.y}
            textAnchor="middle"
            dominantBaseline="middle"
            className="fill-black dark:fill-white font-bold"
            style={{ fontSize: "6px" }}
          >
            {Math.round(slice.percentage)}%
          </text>
        </g>
      )}
    </g>
  );
};

const LegendRow: React.FC<{
  slice: Slice<ChartEntry>;
  formatAmount: (amount: number) => string;
  isHighlighted: boolean;
  onHighlight: (isOver: boolean) => void;
}> = ({ slice, formatAmount, isHighlighted, onHighlight }) => {
  const { tpl, t } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  const { name, amount, color, items } = slice.item;

  const content = (
    <>
      <Dot color={color} className="w-4 h-4 mr-2" />
      <span className="flex-1 min-w-0">
        <span className="font-medium flex items-center gap-1">
          <span className="truncate">{name}</span>
          {items && (
            <>
              <span className={`flex-shrink-0 text-xs ${muted}`}>
                {tpl(t.monthChart.categoryItemCount, { count: items.length })}
              </span>
              <span aria-hidden="true" className={`ml-auto text-xs ${muted}`}>{isOpen ? "▲" : "▼"}</span>
            </>
          )}
        </span>
        <span className={`block text-sm ${muted}`}>
          {formatAmount(amount)} ({slice.percentage.toFixed(items ? 1 : 2)}%)
        </span>
      </span>
    </>
  );
  const rowProps = {
    className: `flex w-full items-center text-left p-2 rounded-lg ${isHighlighted ? "bg-gray-100 dark:bg-gray-700" : ""}`,
    onMouseEnter: () => onHighlight(true),
    onMouseLeave: () => onHighlight(false),
  };

  return (
    <li>
      {items ? (
        <button type="button" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)} {...rowProps}>
          {content}
        </button>
      ) : (
        <div {...rowProps}>{content}</div>
      )}
      {items && isOpen && (
        <ul className="ml-6 mt-1 mb-1 border-l-2 pl-3 border-gray-200 dark:border-gray-600">
          {items.map((item, i) => (
            <li key={i} className="flex items-center py-1 gap-2 text-sm">
              <Dot color={item.color} className="w-3 h-3" />
              <span className="flex-1 truncate">{item.name}</span>
              <span className={muted}>{formatAmount(item.amount)}</span>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
};

/** Pie chart with a list of its entries, the largest one first. */
export default function PieChart({ entries, total, totalClassName, formatAmount }: PieChartProps) {
  const { t } = useI18n();
  const [highlighted, setHighlighted] = useState<number | null>(null);
  const slices = getSlices([...entries].sort((a, b) => b.amount - a.amount), (entry) => entry.amount);
  const highlight = (index: number) => (isOver: boolean) => setHighlighted(isOver ? index : null);

  return (
    <div className="flex flex-col sm:flex-row gap-4 sm:gap-6 items-center sm:items-start">
      <svg aria-hidden="true" className="w-56 h-56 sm:w-64 sm:h-64 flex-shrink-0" viewBox="0 0 100 100" overflow="visible">
        {slices.length === 1 ? (
          <circle cx={CENTER} cy={CENTER} r={RADIUS} fill={slices[0].item.color} className="animate-fadeIn" />
        ) : (
          slices.map((slice, i) => (
            <PieSlice key={i} slice={slice} index={i} isHighlighted={highlighted === i} onHighlight={highlight(i)} />
          ))
        )}
        <circle cx={CENTER} cy={CENTER} r="20" className="fill-gray-50 dark:fill-gray-900" />
        <g textAnchor="middle" dominantBaseline="middle" className="font-bold">
          <text x={CENTER} y="46" className="fill-black dark:fill-white" style={{ fontSize: "6px" }}>{t.monthChart.totalLabel}</text>
          <text x={CENTER} y="54" className={totalClassName} style={{ fontSize: "5px" }}>{total}</text>
        </g>
      </svg>

      <ul className="flex-1 w-full min-w-0 space-y-2">
        {slices.map((slice, i) => (
          <LegendRow
            key={i}
            slice={slice}
            formatAmount={formatAmount}
            isHighlighted={highlighted === i}
            onHighlight={highlight(i)}
          />
        ))}
      </ul>
    </div>
  );
}
