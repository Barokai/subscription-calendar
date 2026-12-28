export interface Slice<T> {
  item: T;
  /** Share of the sum of all slices, 0–100 */
  percentage: number;
  /** In degrees, clockwise from the top */
  startAngle: number;
  endAngle: number;
}

/**
 * Slices of a pie chart. The shares refer to the sum of the slices, not to the total of the month:
 * refunds lower that total but have no slice, so the slices would fill more than the circle.
 */
export function getSlices<T>(items: T[], getAmount: (item: T) => number): Slice<T>[] {
  const sum = items.reduce((total, item) => total + getAmount(item), 0);
  let before = 0;
  return items.map((item) => {
    const startAngle = (before / sum) * 360;
    before += getAmount(item);
    return { item, percentage: (getAmount(item) / sum) * 100, startAngle, endAngle: (before / sum) * 360 };
  });
}

// Drawn in a view box of 100 x 100

type Angles = Pick<Slice<unknown>, "startAngle" | "endAngle">;

export const CENTER = 50;
export const RADIUS = 45;

function getPoint(angle: number, radius: number): { x: number; y: number } {
  const radians = ((angle - 90) * Math.PI) / 180;
  return { x: CENTER + radius * Math.cos(radians), y: CENTER + radius * Math.sin(radians) };
}

/** SVG path of a slice. Not for a whole circle: start and end would be the same point, and nothing is drawn. */
export function getSlicePath({ startAngle, endAngle }: Angles): string {
  const start = getPoint(startAngle, RADIUS);
  const end = getPoint(endAngle, RADIUS);
  const isLong = endAngle - startAngle > 180 ? 1 : 0;
  return `M ${CENTER} ${CENTER} L ${end.x} ${end.y} A ${RADIUS} ${RADIUS} 0 ${isLong} 0 ${start.x} ${start.y} Z`;
}

/** Where the percentage of a slice is written */
export function getLabelPoint({ startAngle, endAngle }: Angles): { x: number; y: number } {
  return getPoint((startAngle + endAngle) / 2, RADIUS * 0.7);
}

/** Entries by category, the largest one first. Those without a category are called `otherName`. */
export function groupByCategory<T extends { amount: number; category: string | null }>(
  entries: T[],
  otherName: string
): { name: string; amount: number; items: T[] }[] {
  const groups = new Map<string, T[]>();
  for (const entry of entries) {
    const name = entry.category?.trim() || otherName;
    groups.set(name, [...(groups.get(name) ?? []), entry]);
  }
  return [...groups]
    .map(([name, items]) => ({ name, items, amount: items.reduce((sum, { amount }) => sum + amount, 0) }))
    .sort((a, b) => b.amount - a.amount);
}
