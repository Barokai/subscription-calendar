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
